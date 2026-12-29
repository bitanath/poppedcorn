# AGENTS.md — Popped Corn (Devvit Web)

## What this project is
**Popped Corn** is a Reddit **Devvit Web** game for **r/poppedcorn** (https://www.reddit.com/r/poppedcorn/).

Turn-based movie guessing game:
- **Home screen** (expanded): Play Game + View Leaderboard buttons, pixel stats panel (Level/XP, Hints, Time, Solved), sign-in prompt for guests.
- **Question scene**: poster shown as a **128×128 block grid** by default (pixel colors from `posterhints/` + letters in every cell; title letters appear with exact multiplicity, all other cells are random letters NOT in the title; white on dark / black on light). **No text clue shown until Hint powerup is used.**
- Player clicks letter cells directly on the poster grid in order (no separate letter bank; answer blanks only). Each click plays optimized GSAP Start → Expanded (actual poster image shown for 3s) → Start reveal, then grid shows result. **Correct next letter: −1s + that grid cell flashes green. Wrong letter: −2s + grid cell flashes red.** Round starts at **120s**; countdown continues independently. Server-authoritative via `POST /api/round/letter` (Redis round stores progress/deadline; atomic penalties). Points = 1 per correct guess (leaderboard = movies guessed correctly); XP +10 per solve; no difficulty/time multiplier. Skip lives in the header. No movie reveal on miss/time-up/skip.
- **Two powerups** (3 Hint + 3 Time seeded per user in Redis; guests get 3/3 per round; every correct guess grants +1 Hint +1 Time):
  - **Hint** button (kernel mascot icon for the movie) → 3s transparent overlay with red/black animated sunburst + matching popcorn mascot pop-out/vignette → reveals cryptic text hint in animated `pixelitanime.gif` marquee frame layered over the poster grid, with ✕ top-right to close.
  - **Time** button (`lightbulb.gif` icon) beside Hint → additive **+60s** to current deadline.
  - Both show kernel→popcorn explosion/pop animation via the movie's matched mascot pair.
- **Progression**: XP / levels; level-up grants +1 Time powerup.
- **Leaderboard**: top players + current player's rank + real **Snoomojis** (server `reddit.getSnoovatarUrl`, cached in `app:avatars`, bundled fallback).
- **Daily puzzle = Devvit custom inline post (`daily` entrypoint) via cron** (no daily UI/mode in app): renders ONLY Gemini-rephrased cryptic clue + emoji + “Play In Popped Corn” link; its own postData `{dailyPost:true, dailyMovieHash, dailyClue, dailyEmoji}` auto-starts that exact movie on Play. Main game post Play Game always starts a random movie.
- **Infinite hints**: a free LLM (Google Gemini API, approved provider) rephrases cryptic hints (used for daily post, cached; fallback original clue).

## Non-negotiable project rules

### 1. Devvit Web only
- Use the **Devvit Web** architecture: `devvit.json`, `src/client/` (web app) + `src/server/` (Node endpoints), `@devvit/web` SDK.
- `devvit.json` is the single config: `name`, `post.entrypoints`, `server`, `permissions`, `menu`, `triggers`, `scheduler`, `settings`, `scripts`, `sourceIgnores`.
- **Never rename the app slug** (`popped-corn-game`) in `devvit.json`. The slug namespaces the app installation and its Redis data; renaming creates a fresh empty database.
- Server bundle must compile to **CommonJS** (`dist/server/index.cjs`); no ES module server output.
- No `fs` or native Node packages in the runtime.

### 2. No global or system packages — everything local & pinned
- **NEVER install packages globally or system-wide.** No `npm install -g`, no `pip install` into system/user site-packages, no reliance on globally-installed CLIs or libraries. Every runtime must be able to rebuild from a fresh checkout with only a local Node install and a local Python venv.
- **Node/JS:** every dependency is declared and version-pinned in `package.json` (installed locally into `node_modules`); invoke tools via `npx` or npm scripts (`npm run build`, `npx devvit ...`).
- **Python:** all Python tooling runs inside a **project-local virtual environment** (`.venv/` at the repo root, git-ignored). All Python deps are pinned in `requirements.txt` and installed with `.venv/bin/pip install -r requirements.txt`; scripts are invoked as `.venv/bin/python ...`. Never use the system Python or user-site packages.
- Lockfile (`package-lock.json`) is committed. Node >= 24, TypeScript strict.
- Client uses React 19 + Vite 8 + TypeScript + **Panda CSS** (local devDependency, token/recipe theming, zero runtime CSS injection) with a Blocks-style UI kit. Server uses Hono (see official `devvit-template-react`).
- Pin `@devvit/web`, `devvit` CLI, etc. to compatible 0.15.x versions.

### 3. Only well-supported Devvit Web features
Use documented, stable features:
- Post entrypoints & view modes: inline splash entrypoint → `requestExpandedMode()` from `@devvit/web/client` for full-screen timed gameplay; optional `_direct_launch` entrypoint.
- Server endpoints under `/api/*` (Hono), client calls `fetch('/api/...')`; internal endpoints under `/internal/*`.
- Redis (`@devvit/redis` via `@devvit/web/server`) for all persistent state.
- Reddit API, scheduler, triggers, menu items, forms, settings & secrets, HTTP fetch (allow-listed domains).
- Client effects: `showToast`, `showForm`, `navigateTo`, `showShareSheet`, `getShareData`, `showLoginPrompt`, `connectRealtime` (Realtime is supported).
- Logged-out play: `context.userId` may be absent; never gate core play behind login; prompt at natural breakpoints with `showLoginPrompt()`.

Avoid experimental/unstable features: inline interactive web views (experimental), chromeless posts, Blob Storage (invite-only beta), external endpoints. Do not depend on them.

### 4. Platform limits (design around these)
- **App bundle (client + server + bundled static assets): 32 MB hard cap.** Keep sourcemaps off for production builds.
- Server endpoint: **30s max**, 4MB request / 10MB response. HTTP fetch timeout 30s.
- Client fetch: same-origin `/api/*` only; **no external domains from client** (CSP locked). All third-party calls happen server-side.
- No websockets/streaming/chunked responses; Realtime channels or short polling only.
- `localStorage` is wiped on every app version (iframe URL changes). **Redis is the source of truth**; `localStorage` only for transient logged-out pending state, migrated on login.
- Redis: 5MB request size, 100MB storage while unpublished / 5GB published, 40k cmd/s, no keyspace scan (always use known, stable key names / hashes), no lists or sets (use sorted sets), transactions `watch/multi/exec` limited (20 concurrent, 5s timeout).
- **Server-authoritative timer**: store round start/deadline timestamp in Redis; client only renders countdown; validate guesses/powerups against server clock (webviews get backgrounded/throttled).

### 5. LLM provider (infinite hints) — Devvit-allowed only
- Devvit HTTP Fetch policy allows **only** `api.openai.com` and `generativelanguage.googleapis.com` as AI providers. **OpenRouter is NOT allowed** and will be denied in review. Self-hosted LLMs (Llama/Mistral/Hugging Face, WASM-bundled, etc.) are **not approved**.
- Default provider: **Google Gemini API free tier** (`generativelanguage.googleapis.com`). Keep it behind a single server module (`src/server/llm.ts`) so the provider/model is swappable.
- Pick a **Flash-Lite-class** free-tier model (free-tier RPD is small for top models; check project limits in AI Studio). Current default: `gemini-2.5-flash-lite`. Free-tier content may be used to improve Google products — send only our own movie clue text, **never usernames or Reddit/user data**.
- API key: global secret setting `geminiApiKey` in `devvit.json` (`"isSecret": true`), set via `npx devvit settings set geminiApiKey`; read only server-side via `settings.get(...)`. Never send the key or raw provider calls to the client.
- Add `generativelanguage.googleapis.com` to `permissions.http.domains` in `devvit.json`.
- README must contain a **"Fetch Domains"** section listing each domain + why it's needed; app also requires Terms & Conditions and Privacy Policy links in app details when using fetch.
- Rephrase prompt: rewrite a given cryptic movie hint into a new cryptic hint with the same meaning/style, **never reveal the movie title**, no plot spoilers, short one-liner, JSON-only response. Validate/trim the response; reject if it contains the movie name.
- **Cache** generated hint variants in Redis (`app:llm_hints` hash, capped at 10 per movie) and reuse them so the free quota isn't hammered. Always **fallback to the original clue** on timeout/error/quota exhaustion (429). Never let LLM failure block gameplay.
- Prefer pre-baking a pool of rephrased clues offline (Gemini) into compact JSON so gameplay rarely needs live calls.

### 6. Content integrity — every movie has a posterhint image
- Source of truth: `src/server/movies_all.json` — **1004 canonical movies**, deduped by hash. Keep schema: `name`, `description`, `clues`, `hash`, `funfact`, `similar`, `emoji`, `caption`, `thumbnail` (duplicate rows were merged into `clues` arrays; `description` is `clues[0]`).
- **Hard rule: every movie MUST have a matching image in `posterhints/`.** `scripts/validate_content.py` enforces 1:1 coverage (normalized lowercase-alphanumeric filename + `.jpg`, non-empty) and runtime sync; run before build/publish and fail on any missing image. Missing images are never silently replaced with a placeholder.
- **Asset budget fits in the 32 MB app bundle**: `scripts/build_content.py` generates `src/server/data/movies.json` (trimmed runtime data) and 384px WebP poster hints in `src/client/public/posters/` (~9 MB total). Keep only art the game uses; never bundle `assets/` or `posterhints/` originals (excluded via `sourceIgnores`).

## Architecture

```
devvit.json
src/
  client/          React + Vite + TS + Panda CSS retro pixel web app
    splash.html / splash.tsx   inline cover entrypoint → requestExpandedMode('game')
    game.html / game.tsx       expanded app (Home → Play Game → question scene)
    screens/CoverScreen.tsx    Blocks-style cover page (pixel title, starburst, 2 buttons)
    App.tsx                    Home/Play/Result/Leaderboard + daily deep-link (getShareData/postData)
    api.ts                     typed fetch wrappers for /api/*
    grid.ts                    128×128 letter grid layout (title letters + non-title fillers) & 3×5 font
    components/                HomeScreen, GameScreen, ResultScreen, LeaderboardScreen,
                               PosterGrid (canvas), PowerupPopup (sunburst + mascot pop overlay)
    ui/                        Blocks-like React kit: VStack/HStack/ZStack/Spacer,
                               PixelText/PixelParagraph/PixelButton/PixelImage/PixelPanel/
                               PixelBar/PixelFrame/Sunburst/Screen + palette
    styled-system/             Panda CSS generated code (git-ignored, via `npm run codegen`)
    index.css                  Panda layers + keyframes/animations (powerup pop, sunburst rotate)
    public/                    art assets, poster webps, mascots/*.webp (built), marquee, confetti
  server/          Hono server (bundled to CJS by Vite)
    index.ts       app entry, mounts /api and /internal (menu, triggers, cron)
    routes/api.ts  /api/init, /api/round, /api/round/letter, /api/round/giveup, /api/round/hint, /api/round/time, /api/leaderboard
    routes/menu.ts /internal/menu/post-create, /internal/menu/daily-test (mod menu)
    routes/triggers.ts onAppInstall/create post, onAppUpgrade (migrates post id + one-time test daily post)
    routes/cron.ts /internal/cron/daily (scheduled daily text post)
    daily.ts       daily movie + Gemini clue rephrase + native text post + devvitshare link + postData update
    game.ts        round/timer/letter validation/powerups/leaderboard/snoomoji logic (authoritative)
    store.ts       Redis key schema + profile/powerup/avatar helpers
    llm.ts         Gemini hint rephrasing + validation
    content.ts     movies, posters, mascot-pair/movie-mascot lookup helpers
    data/movies.json        trimmed runtime content (built; includes emoji)
    data/mascot-pairs.json  kernel mascot filename → popcorn mascot filename (editable)
    data/movie-mascots.json movie hash/name → kernel mascot filename (editable, all 1004)
    data/mascot-assets.json generated filename → public URL manifest
    movies_all.json         canonical 1004 movies (source of truth, not bundled)
  shared/api.ts    shared types/constants (120s round, penalties, powerup counts) + helpers
scripts/
  build_content.py     dedupe movies, build runtime JSON + WebP posters + processed mascot webps/manifest
  validate_content.py  enforce 1004 movies, posterhint coverage, mascot mappings & assets
.venv/                 local Python environment (git-ignored)
mascots/               original kernel/popcorn asset folders (git-ignored from review via sourceIgnores)
```

### Redis key schema (stable, centralized — no scan)
- `app:players` hash: `userId -> JSON` profile `{ xp, level, solved }`
- `app:powerups:hint` / `app:powerups:time` hashes: `userId -> integer` inventories (atomic `hIncrBy`; seeded 3 each; +1 each per correct guess)
- `app:usernames` hash: `userId -> username`
- `app:avatars` hash: `userId -> snoovatar URL` (cached)
- `app:leaderboard` sorted set: member `userId`, score = total points/XP
- `app:seen:{userId}` hash: solved movie hashes (catalogue resets after all 1004 solved)
- `app:meta` hash: `gamePostId`, `dailyPost:{date}`, `testDailyPosted`
- `app:daily:{YYYY-MM-DD}` hash: daily post details (`movieHash`, `clue`, `emoji`, `postId`)
- `app:round:{roundId}` hash: authoritative round state (`owner`, `movieHash`, `deadline` (numeric, decremented via `hIncrBy`), `clue`, `progress`, `hintUsed`/`timeUsed` (guest), `multiplier`, `submitted`); expires after 1h
- `app:llm_hints` hash: cached Gemini hint variants (optional)
- `app:movie_stats` hash: `<hash>:attempts` / `<hash>:solves` for difficulty multipliers
All inventory/score/time mutations use atomic Redis commands (`hIncrBy`, `zIncrBy`) and rollback on insufficient powerups. Handle quota/storage write failures gracefully.

### Gameplay & API surface
- `GET /api/init` → username/login, profile + powerup counts; caches current user snoovatar.
- `POST /api/round {movieHash?}` → 120s round for validated deep-link/daily movie or random unseen movie; returns grid poster URL, answer, letter bank, deadline, mascot URLs, powerups (no clue).
- `POST /api/round/letter {roundId, letter}` → server validates next title letter; atomic deadline `hIncrBy(-1000)` correct / `(-2000)` wrong; returns new deadline, solved/expired, result on completion.
- `POST /api/round/giveup {roundId}` → finalizes round as failed/expired, returns solution.
- `POST /api/round/hint {roundId}` → spends Hint powerup, returns cryptic clue; client plays 3s sunburst/popcorn overlay then shows clue in gif frame over grid.
- `POST /api/round/time {roundId}` → spends Time powerup, atomic `deadline += 60000` (additive).
- `GET /api/leaderboard` → top 10 + caller rank/score + total + snoovatar avatar URLs.
- `POST /internal/menu/post-create` → `reddit.submitCustomPost({ entry: 'default' })`, stores `gamePostId`.
- `POST /internal/menu/daily-test` → mod menu to run daily text post immediately.
- `POST /internal/cron/daily` → scheduled daily native text post (clue + emoji + `devvitshare` link) + postData update.
- Client daily link resolution: `getShareData()` movieHash → else `context.postData.dailyMovieHash` when `dailyDate` is today; Home shows daily badge and Play Game starts that movie.
- Client share results via `showShareSheet`; logged-out users prompted with `showLoginPrompt`; guests get 3/3 powerups per round tracked in round state.
- WIP note: round data includes the answer for the 128×128 letter grid/pattern UX; server re-validates every letter click and timer.

## Dev workflow
- `npm install` — local JS deps only.
- `python3 -m venv .venv && .venv/bin/pip install -r requirements.txt` — local Python env.
- `npm run content` — rebuild deduped canonical movies, runtime JSON (with emoji), WebP poster hints, processed mascot WebPs + manifest.
- `npm run validate:content` — enforce 1004 canonical movies + posterhint coverage + built posters + mascot maps/assets.
- `npm run codegen` — generate Panda CSS `styled-system` (auto-run by test:types/build).
- `npm run test:types` — `panda codegen` + `tsc --build`.
- `npm run build` — validate + codegen + Vite build (`dist/client`, `dist/server/index.cjs`).
- `npm run dev` — `devvit playtest` (uses `dev.subreddit`); `npm run deploy` — typecheck + build + `devvit upload`; `npm run launch` — publish.
- `npx devvit settings set geminiApiKey` — set optional Gemini API key secret.
- Python tooling only via `.venv/bin/python` (never system Python).
- Build must pass TypeScript + content validation cleanly before upload/publish.

## Code conventions
- TypeScript strict; shared types/helpers between client and server live in `src/shared/`.
- Secrets and external fetches only in server code.
- Deterministic daily selection (UTC day number modulo catalogue) — never `Math.random()` for daily.
- UI look/feel: retro pixel-art Blocks aesthetic. Use the Blocks-like React kit in `src/client/ui/` (`VStack/HStack/ZStack/Spacer`, `PixelText` for all text, `PixelButton`, `PixelPanel`, `PixelFrame`, `Sunburst`, `Screen`). Theme tokens live in `panda.config.ts`; static component styles via Panda `cva`/`css`; layout wrappers use inline flex styles so arbitrary Blocks props work without Panda extraction gaps. Keep `PixelText` as the primary text renderer (all copy/buttons/labels/stats); emoji glyphs are rendered as asset icons instead. Question screen defaults to the 32×32 DOM `PosterGrid` of clickable letter cells, each showing a 4×4 pixel block (128×128 effective; white grid lines; no clue; GSAP intro/click ripple); Hint powerup plays the 3s `PowerupPopup` (sunburst + kernel→popcorn mascot) then overlays clue in animated `pixelitanime.gif` frame with ✕ close; celebration screen uses rotating red/black `Sunburst` + confetti. Mascot pair/movie mapping JSONs in `src/server/data/` are human-editable; all screens responsive on mobile widths.
- Keep the app slug stable (`popped-corn-game`); never rename it.
