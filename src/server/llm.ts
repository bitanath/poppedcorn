import { redis, settings } from '@devvit/web/server';
import { normalizeGuess } from '../shared/api';
import type { Movie } from './content';
import { KEYS } from './store';

const GEMINI_MODEL = 'gemini-3.5-flash-lite';
const GEMINI_TEMPERATURE = 1.2;
const GEMINI_TIMEOUT_MS = 10_000;
const MIN_HINT_LENGTH = 8;
const MAX_HINT_LENGTH = 120;
const HINT_SLOTS = 4;
const HINT_CACHE_TTL_MS = 96 * 60 * 60 * 1000; // 4 days
const DAILY_REQUEST_CAP = 400;
const PACIFIC_TZ = 'America/Los_Angeles';

const TITLE_STOPWORDS = new Set([
  'the', 'and', 'with', 'from', 'that', 'this', 'into', 'onto', 'over', 'under',
  'part', 'episode', 'chapter', 'movie', 'film', 'series', 'story', 'tales', 'tale',
  'return', 'returns', 'rise', 'dawn', 'new', 'old', 'last', 'first', 'final',
  'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'for', 'are', 'but', 'not', 'you', 'your', 'his', 'her', 'its', 'our', 'their',
  'they', 'them', 'she', 'him', 'who', 'what', 'when', 'where', 'why', 'how',
  'all', 'any', 'can', 'has', 'had', 'was', 'were', 'will', 'would', 'could',
  'should', 'about', 'after', 'before', 'between', 'through', 'during', 'without',
  'again', 'then', 'than', 'too', 'very', 'just', 'also', 'more', 'most', 'some',
  'such', 'only', 'own', 'same', 'both', 'each', 'few', 'many', 'much', 'other',
  'another', 'being', 'been', 'have', 'does', 'did', 'doing', 'done', 'away',
  'back', 'home', 'day', 'days', 'night', 'life', 'love', 'world',
]);

interface HintRecord {
  movieHash: string;
  hint: string;
  cachedAt: number;
  model: string;
}

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string; thought?: boolean }>;
    };
  }>;
}

interface ParsedHints {
  hints?: unknown;
}

function baseClue(movie: Movie): string {
  return movie.clues[0] ?? '';
}

function buildPrompt(movie: Movie, originalClue: string, previousHints: string[]): string {
  const similar = (movie.similar ?? []).join(', ');
  const emoji = (movie.emoji ?? []).join(' ');
  const lines = [
    'You are writing cryptic hints for a movie guessing game.',
    'Players see a pixelated movie poster and can reveal ONE hint. A good hint is an oblique, playful, clever one-liner that teases the movie without naming it or spoiling its plot. It should keep the meaning and difficulty of the original clue, but sound fresh.',
    '',
    'Movie context (never reveal the movie title or any title words in your hints):',
    `Title: ${movie.name}`,
    `Original clue: ${originalClue}`,
    `Fun fact: ${movie.funfact}`,
    `Similar movies (context only; never mention them): ${similar}`,
    `Emoji hints: ${emoji}`,
  ];

  if (previousHints.length > 0) {
    lines.push(
      '',
      'Previous hints (do not repeat, reword, or reuse these angles):',
      JSON.stringify(previousHints)
    );
  }

  lines.push(
    '',
    'Write 4 distinct cryptic hints for this movie.',
    'Rules:',
    '- Each hint: one sentence, max 120 characters, plain text, no quotes, no emoji, no markdown.',
    '- Never include the movie title or any significant word from the title.',
    '- No actor, director, or character names; no release year or box-office facts.',
    '- Keep the same meaning and difficulty as the original clue - not more literal, not more vague.',
    '- Output JSON only, with plain unnumbered strings: {"hints": ["hint one", "hint two", "hint three", "hint four"]}'
  );

  return lines.join('\n');
}

function sanitizeHint(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  let text = raw.replace(/\s+/g, ' ').trim();
  text = text.replace(/^["'`\u2018\u2019\u201c\u201d]+|["'`\u2018\u2019\u201c\u201d]+$/g, '').trim();
  text = text.replace(/^(?:\d{1,2}\s*[.):-]|[-*\u2022])\s+/, '').trim();
  text = text.replace(/^["'`\u2018\u2019\u201c\u201d]+|["'`\u2018\u2019\u201c\u201d]+$/g, '').trim();
  return text;
}

function titleTokens(movieName: string): string[] {
  const tokens = movieName.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  return tokens.filter((token) => token.length >= 4 && !TITLE_STOPWORDS.has(token));
}

function leaksTitle(hint: string, movieName: string): boolean {
  const fullTitle = normalizeGuess(movieName);
  const normalizedHint = normalizeGuess(hint);
  if (fullTitle.length >= 4 && normalizedHint.includes(fullTitle)) return true;
  return titleTokens(movieName).some((token) => normalizedHint.includes(token));
}

function meaningfulTokens(value: string): Set<string> {
  const tokens = value.toLowerCase().match(/[a-z0-9]+/g) ?? [];
  return new Set(tokens.filter((token) => token.length >= 3 && !TITLE_STOPWORDS.has(token)));
}

function isNearDuplicate(a: string, b: string): boolean {
  if (normalizeGuess(a) === normalizeGuess(b)) return true;
  const aTokens = meaningfulTokens(a);
  const bTokens = meaningfulTokens(b);
  if (aTokens.size === 0 || bTokens.size === 0) return false;
  let intersection = 0;
  for (const token of aTokens) {
    if (bTokens.has(token)) intersection += 1;
  }
  const union = aTokens.size + bTokens.size - intersection;
  return union > 0 && intersection / union >= 0.7;
}

function validateHints(
  rawHints: unknown[],
  movieName: string,
  originalClue: string,
  previousHints: string[]
): string[] {
  const accepted: string[] = [];
  const reference = [originalClue, ...previousHints].filter((value) => value.length > 0);

  for (const raw of rawHints) {
    const hint = sanitizeHint(raw);
    if (hint.length < MIN_HINT_LENGTH || hint.length > MAX_HINT_LENGTH) continue;
    if (leaksTitle(hint, movieName)) continue;
    if (reference.some((existing) => isNearDuplicate(hint, existing))) continue;
    if (accepted.some((existing) => isNearDuplicate(hint, existing))) continue;
    accepted.push(hint);
    if (accepted.length >= HINT_SLOTS) break;
  }
  return accepted;
}

function extractRawHints(text: string): unknown[] {
  if (!text) return [];
  const cleaned = text.replace(/```(?:json)?/gi, '').replace(/```/g, '').trim();
  let parsed: unknown = null;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        parsed = JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        parsed = null;
      }
    }
  }
  if (Array.isArray(parsed)) return parsed;
  if (parsed && typeof parsed === 'object') {
    const hints = (parsed as ParsedHints).hints;
    if (Array.isArray(hints)) return hints;
  }
  return [];
}

function pacificDateKey(now = Date.now()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: PACIFIC_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(now));
  const part = (type: string): string => parts.find((entry) => entry.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
}

export async function getHintBudgetRemaining(now = Date.now()): Promise<number> {
  const raw = await redis.get(KEYS.hintBudget(pacificDateKey(now)));
  const used = raw ? parseInt(raw, 10) : 0;
  const safeUsed = Number.isFinite(used) ? used : 0;
  return Math.max(0, DAILY_REQUEST_CAP - safeUsed);
}

async function consumeHintBudget(now = Date.now()): Promise<boolean> {
  const key = KEYS.hintBudget(pacificDateKey(now));
  const next = await redis.incrBy(key, 1);
  if (next === 1) {
    await redis.expire(key, 2 * 24 * 60 * 60);
  }
  return next <= DAILY_REQUEST_CAP;
}

async function readHintCache(movieHash: string): Promise<HintRecord[]> {
  const fields = Array.from({ length: HINT_SLOTS }, (_, index) => `${movieHash}:${index}`);
  const values = await redis.hMGet(KEYS.llmHints, fields);
  const records: HintRecord[] = [];
  for (const value of values) {
    if (!value) continue;
    try {
      const parsed = JSON.parse(value) as Partial<HintRecord>;
      if (typeof parsed.hint !== 'string' || parsed.hint.length === 0) continue;
      if (typeof parsed.cachedAt !== 'number') continue;
      records.push({
        movieHash: typeof parsed.movieHash === 'string' ? parsed.movieHash : movieHash,
        hint: parsed.hint,
        cachedAt: parsed.cachedAt,
        model: typeof parsed.model === 'string' ? parsed.model : '',
      });
    } catch {
      // Ignore corrupt cache slots.
    }
  }
  return records;
}

async function writeHintCache(movieHash: string, hints: string[], cachedAt: number): Promise<void> {
  const fieldValues: Record<string, string> = {};
  for (let index = 0; index < Math.min(hints.length, HINT_SLOTS); index += 1) {
    const hint = hints[index];
    if (!hint) continue;
    const record: HintRecord = { movieHash, hint, cachedAt, model: GEMINI_MODEL };
    fieldValues[`${movieHash}:${index}`] = JSON.stringify(record);
  }
  if (Object.keys(fieldValues).length > 0) {
    await redis.hSet(KEYS.llmHints, fieldValues);
  }
  const leftovers: string[] = [];
  for (let index = hints.length; index < HINT_SLOTS; index += 1) {
    leftovers.push(`${movieHash}:${index}`);
  }
  if (leftovers.length > 0) {
    await redis.hDel(KEYS.llmHints, leftovers);
  }
}

async function requestHints(
  movie: Movie,
  originalClue: string,
  previousHints: string[]
): Promise<string[]> {
  let apiKey: string | undefined;
  try {
    apiKey = await settings.get<string>('geminiApiKey');
  } catch (error) {
    console.warn('Gemini key lookup failed:', error instanceof Error ? error.message : error);
    return [];
  }
  if (!apiKey) return [];
  if (!(await consumeHintBudget())) return [];

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          contents: [
            { role: 'user', parts: [{ text: buildPrompt(movie, originalClue, previousHints) }] },
          ],
          generationConfig: {
            temperature: GEMINI_TEMPERATURE,
            maxOutputTokens: 2048,
          },
        }),
        signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
      }
    );

    if (!response.ok) {
      console.warn(`Gemini hints request failed: ${response.status}`);
      return [];
    }

    const data = (await response.json()) as GeminiResponse;
    const parts = data.candidates?.[0]?.content?.parts ?? [];
    const rawText = parts
      .filter((part) => part.thought !== true)
      .map((part) => part.text ?? '')
      .join('')
      .trim();
    if (!rawText) return [];

    return validateHints(extractRawHints(rawText), movie.name, originalClue, previousHints);
  } catch (error) {
    console.warn('Gemini hints error:', error instanceof Error ? error.message : error);
    return [];
  }
}

/** Returns [original clue, ...valid cached/generated hints]. Never throws; falls back to original. */
export async function getHintPool(movie: Movie): Promise<string[]> {
  const originalClue = baseClue(movie);
  const now = Date.now();

  try {
    const records = await readHintCache(movie.hash);
    const previousHints = records.map((record) => record.hint);
    const validHints = records
      .filter(
        (record) =>
          record.model === GEMINI_MODEL && now - record.cachedAt < HINT_CACHE_TTL_MS
      )
      .map((record) => record.hint);

    if (validHints.length > 0) {
      return [originalClue, ...validHints];
    }

    if (records.length === 0 && (await getHintBudgetRemaining(now)) <= 0) {
      return [originalClue];
    }

    const generated = await requestHints(movie, originalClue, previousHints);
    if (generated.length > 0) {
      await writeHintCache(movie.hash, generated, Date.now());
      return [originalClue, ...generated];
    }

    const staleHints = [...new Set(previousHints)].slice(0, HINT_SLOTS);
    return [originalClue, ...staleHints];
  } catch (error) {
    console.warn('Hint cache error:', error instanceof Error ? error.message : error);
    return [originalClue];
  }
}

export function hintSlotForDay(now: number, poolLength: number): number {
  if (poolLength <= 0) return 0;
  return Math.floor(now / 86_400_000) % poolLength;
}

async function getCachedHintPool(movie: Movie): Promise<string[]> {
  const originalClue = baseClue(movie);
  try {
    const records = await readHintCache(movie.hash);
    const now = Date.now();
    const valid = records
      .filter(
        (record) =>
          record.model === GEMINI_MODEL && now - record.cachedAt < HINT_CACHE_TTL_MS
      )
      .map((record) => record.hint);
    if (valid.length > 0) return [originalClue, ...valid];
    const stale = [...new Set(records.map((record) => record.hint))].slice(0, HINT_SLOTS);
    return [originalClue, ...stale];
  } catch (error) {
    console.warn('Cached hint read error:', error instanceof Error ? error.message : error);
    return [originalClue];
  }
}

/**
 * Picks a hint from a [original, ...rephrased] pool. Rephrased hints always
 * win the rotation; the original clue is only used when no rephrased hint is
 * cached at all.
 */
export function pickHintFromPool(pool: string[], now: number, movie: Movie): string {
  const original = pool[0] ?? baseClue(movie);
  const rephrased = pool.slice(1).filter((hint) => hint.length > 0 && hint !== original);
  if (rephrased.length > 0) {
    const slot = hintSlotForDay(now, rephrased.length);
    return rephrased[slot] ?? rephrased[0]!;
  }
  return original || baseClue(movie);
}

/** Server-side daily rotation: same hint per UTC day, advances next day. */
export async function pickHintForDay(
  movie: Movie,
  now = Date.now(),
  allowGeneration = true
): Promise<string> {
  const pool = allowGeneration ? await getHintPool(movie) : await getCachedHintPool(movie);
  return pickHintFromPool(pool, now, movie);
}

/** Best-effort cache warm in the background; never throws. */
export async function warmHintPool(movie: Movie): Promise<void> {
  try {
    await getHintPool(movie);
  } catch (error) {
    console.warn('Hint warm error:', error instanceof Error ? error.message : error);
  }
}

const CONGRATS_TIMEOUT_MS = 2_500;
const MAX_CONGRATS_LENGTH = 200;

function fallbackCongrats(username: string, seconds: number): string {
  return `u/${username} guessed it right in just ${seconds} seconds! \u{1F37F}`;
}

function extractCommentText(raw: string): string {
  if (!raw) return '';
  const cleaned = raw.replace(/```(?:json)?/gi, '').replace(/```/g, '').trim();
  let parsed: unknown = null;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start >= 0 && end > start) {
      try {
        parsed = JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        parsed = null;
      }
    }
  }
  if (!parsed || typeof parsed !== 'object') return '';
  const comment = (parsed as { comment?: unknown }).comment;
  return typeof comment === 'string' ? comment.replace(/\s+/g, ' ').trim() : '';
}

/**
 * Short daily-solve congratulation. Uses remaining Gemini quota when available
 * (without sending usernames or movie details to Google); always falls back to
 * a plain template.
 */
export async function buildDailyCongratsMessage(
  username: string,
  seconds: number
): Promise<string> {
  const fallback = fallbackCongrats(username, seconds);
  try {
    if ((await getHintBudgetRemaining()) <= 0) return fallback;
    const apiKey = await settings.get<string>('geminiApiKey');
    if (!apiKey) return fallback;
    if (!(await consumeHintBudget())) return fallback;

    const prompt = [
      'Write one short celebratory Reddit comment for a daily movie-guessing game.',
      'The player guessed today\'s puzzle correctly in {seconds} seconds.',
      'Use the literal placeholder {user} once for the player mention, and {seconds} for the time.',
      'Do not invent a username. Never mention the movie title, plot, actors, or any movie details.',
      'One line, plain text, max 120 characters, no quotes, no markdown, no emoji.',
      'Return JSON only: {"comment":"..."}',
      `Seconds: ${seconds}`,
    ].join('\n');

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey,
        },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 1.0,
            maxOutputTokens: 300,
          },
        }),
        signal: AbortSignal.timeout(CONGRATS_TIMEOUT_MS),
      }
    );
    if (!response.ok) return fallback;

    const data = (await response.json()) as GeminiResponse;
    const parts = data.candidates?.[0]?.content?.parts ?? [];
    const rawText = parts
      .filter((part) => part.thought !== true)
      .map((part) => part.text ?? '')
      .join('')
      .trim();
    const template = extractCommentText(rawText);
    if (!template || !template.includes('{user}')) return fallback;

    const text = template
      .replace(/\{user\}/g, `u/${username}`)
      .replace(/\{seconds\}/g, String(seconds))
      .replace(/\s+/g, ' ')
      .trim();
    if (!text.includes(`u/${username}`) || text.length > MAX_CONGRATS_LENGTH) {
      return fallback;
    }
    return text;
  } catch (error) {
    console.warn('Gemini congrats error:', error instanceof Error ? error.message : error);
    return fallback;
  }
}
