## 🍿 Popped Corn

A Devvit Web game for **r/poppedcorn**: guess the movie from a pixelated poster hint before the 120-second timer runs out.

### How to play
- Open a Popped Corn post on r/poppedcorn, tap **Play Now**, then **Play Game** on the Home screen (or View Leaderboard).
- The movie poster is shown as a **32×32 clickable block grid** where every cell renders a **4×4 block of pixels** (128×128 effective resolution): letters sit only on **pure-black** poster cells (RGB tolerance ≤5) drawn from the movie title (repeated as needed); colored cells show poster pixels without text. The contracted grid has a dark-grey background so subtle grid lines show; the expanded poster uses a pure-black background. No cryptic text clue is shown by default.
- Click letter cells on the poster grid in order to spell the movie title (blanks fill in below). Correct next letter: **+2s** and that cell flashes **green** with a green **+2** flying to the timer; wrong letter: **+1s** and it flashes **red** with a red **+1** flying to the timer. Every round starts with **120 seconds**; Skip is in the header; points = movies guessed correctly (+1 per solve, leaderboard = solve count). Each letter click plays a cell flip/undulation reveal (fold → black-background expanded poster for 3s → unfold back to grid).
- Start with **3 Hint + 3 Time powerups** (synced in Redis for logged-in users; 3/3 per round for guests); every correct guess grants **+1 Hint + 1 Time**:
  - **Hint** (kernel mascot icon): plays a 3s sunburst + kernel→popcorn mascot pop-out overlay, then reveals the cryptic clue inside the animated marquee frame over the poster grid (✕ closes it).
  - **Time** (`lightbulb.gif` icon): kernel→popcorn burst + adds **+60s** additively to the current deadline.
- Level up from XP; each level-up grants +1 Time powerup (in addition to +1 of each on every correct guess).
- Climb the **leaderboard** (top 10 + your rank + real Reddit Snoomojis).
- **Daily puzzle**: a scheduled cronjob posts a native subreddit text post containing ONLY a cryptic clue (one of the movie's 4 Gemini-generated hints or the original, rotated daily) + emoji hints + a link that opens the game on that exact movie (Devvit `devvitshare` deep link + postData fallback). The launched round reuses that exact daily clue when available; a correct daily solve posts a congratulatory comment (e.g. `u/name guessed it right in just 12 seconds!`), optionally phrased by Gemini when quota allows.
- **Correct result screen**: plays the kernel→popcorn pop, then shows the unpixellated landscape art inside a rounded dark-red lit cabinet frame, the movie title, the cryptic clue and its actual fun fact; only Leaderboard (left, rotating trophy gif) and Next Movie (right) buttons are shown.
- Logged-in players cycle through unseen movies (no repeats until all 1,004 are shown).

Playing logged out works; sign in to save progress, powerups and leaderboard scores.

### Features
- Built on **Devvit Web** (React 19 + Vite 8 + TypeScript + custom CSS client, Hono Node server, `devvit.json`).
- 1004 canonical movies with cryptic clues, fun facts, emoji hints, bait-title letter banks, and a matching poster hint image for every movie.
- Server-authoritative 120s round timer, per-letter click validation/penalties, and powerup inventory; Redis-backed profiles, leaderboards, seen list, snoovatar cache and daily post state.
- Mascot system: `assets/mascots/kernel` ↔ `assets/mascots/popcorn` matched via `src/server/data/mascot-pairs.json` and per-movie assignment in `src/server/data/movie-mascots.json` (both human-editable).
- Daily cron (`/internal/cron/daily`, daily 00:00 UTC) posts a native text post with a daily-rotated clue + emoji + deep link to the exact movie; moderator menu item "Post daily Popped Corn puzzle now" runs it on demand.
- LLM hints via Google Gemini `gemini-3.5-flash-lite` (free tier, high temperature), read from a server-side secret; one request generates 4 cryptic variants with movie context (title, original clue, fun fact, similar titles, emoji), excluding the previous batch to avoid repeats. Hints are cached denormalized in `app:llm_hints` (`{movieHash}:{slot}` → `{movieHash, hint, cachedAt, model}`) for 4 days. Each movie's pool is original + 4 variants, rotated by UTC day number so the same hint never appears on consecutive days; one hint is selected server-side per round. Falls back to stale cache or the original clue if unset/unavailable.
- Staggered hint prewarm cron (`/internal/cron/hint-refresh`, every 6 minutes, one movie per tick, ~240 requests/day, 400/day Pacific-aligned budget cap) refreshes stale movies around the 4-day window.
- Logged-out play, real Snoomojis on leaderboard, share sheet support.

### Configuration
Global secret setting in `devvit.json`:
- `geminiApiKey` (secret, optional): free-tier Gemini API key from https://aistudio.google.com/api-keys. Without it, hints gracefully fall back to the original clue. Set it after your first playtest/installation:
  ```sh
  npx devvit settings set geminiApiKey
  ```

### Development
All dependencies are local and pinned — do not install packages globally.

```sh
npm install                                  # local JS deps (package-lock.json committed)
python3 -m venv .venv                        # local Python venv for content tooling
.venv/bin/pip install -r requirements.txt
npm run content                              # dedupe/validate movies + compress poster hints to WebP
npm run validate:content                     # fail if any movie lacks a poster hint
npm run test:types
npm run build                                # validate + Vite build (client + CJS server)
npm run dev                                  # devvit playtest (prompts for/uses a small test subreddit)
npm run deploy                               # typecheck + build + devvit upload
npm run launch                               # deploy + devvit publish
```

After uploading, install the app on r/poppedcorn and use the moderator menu item **"Create Popped Corn post"** to submit a game post:

```sh
npx devvit install r/poppedcorn
```

For local playtesting, `devvit playtest` requires a small test subreddit you moderate (under 200 subscribers) — use `DEVVIT_SUBREDDIT=your_test_sub npm run dev` or let the CLI auto-create one.

### Content pipeline
- `src/server/movies_all.json` is the canonical source of truth: **1004 unique movies** (deduped by hash; duplicate entries merged into `clues` arrays with alternate cryptic descriptions).
- `assets/posterhints/` holds the 1024×1024 source poster hints — every movie must have a matching `<normalized-name>.jpg`; `scripts/validate_content.py` enforces 1:1 coverage. `assets/artifacts/` holds local UI backup art (gifs/pngs).
- `src/server/data/mascot-pairs.json` maps each kernel mascot filename to its matching popcorn mascot; `src/server/data/movie-mascots.json` assigns every movie a kernel mascot.
- `scripts/build_content.py` writes `src/server/data/movies.json` (runtime data with emoji), `src/client/public/posters/*.webp` (square poster hints), `src/client/public/unpixellated/*.webp` (correct-reveal landscape art from `assets/unpixellated/`, alpha preserved), and trimmed/compressed mascot WebPs + `mascot-assets.json` so the app bundle stays under Devvit's 32 MB cap.
- Originals under `assets/` (posterhints, pixellated/unpixellated art, mascots, artifacts) are excluded from the app review source archive via `sourceIgnores` and are gitignored/local-only. Run `.venv/bin/python scripts/build_content.py` after restoring the content files.

### Fetch Domains
The following domain is requested for this app:

- `generativelanguage.googleapis.com` — Used server-side to call the Google Gemini API (approved LLM provider) to generate cryptic movie hint variants. Only movie metadata (title, original clue, fun fact, similar titles, emoji) is sent; no usernames, scores, or other Reddit/user data.

Since the app uses HTTP fetch and an LLM, publishing requires links to the app's own Terms of Service and Privacy Policy in the app details form, plus a README "Fetch Domains" section (this section).

### Limits and notes
- App bundle (client + server + bundled static assets) must stay under 32 MB; current build is well under.
- Server endpoints: 30s max, 4MB request / 10MB response. Client fetches are same-origin `/api/*` only.
- Redis is the source of truth (`localStorage` is wiped on app version updates).
- App slug is `popped-corn-game` — do not rename it (renaming creates a new installation with an empty database).
