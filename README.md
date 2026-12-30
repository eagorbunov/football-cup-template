# Football Cup Template — Live Youth Tournament App

A lightweight, mobile-first web application & PWA for running youth football tournaments (FUNino, indoor cups, mini-leagues) with **zero infrastructure overhead** on Cloudflare Pages, Workers, and D1.

Built for real matchday conditions: coaches enter scores from their phones in seconds using one shared password, while parents, players, and spectators follow live tables, schedules, and automatically calculated knockout brackets with no login required.

![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)
![Stack: React + Hono + Cloudflare D1](https://img.shields.io/badge/Stack-React%20%7C%20Hono%20%7C%20Cloudflare%20D1-F38020.svg)
![Languages: EN / DE](https://img.shields.io/badge/i18n-EN%20%7C%20DE-10B981.svg)

---

## Walkthrough Preview

![Football Cup Template Walkthrough](docs/walkthrough.gif)

*[Download HD walkthrough video (MP4)](docs/walkthrough.mp4)*

---

## Features

- **Public Read-Only Scoreboard (No Login):** Live matchday dashboard, full chronological schedule with field/stage filters & breaks, live group standings, interactive playoff bracket, and final placements.
- **Single-File Customization (`tournament.config.json`):** Configure club colors, club crest, event info, timezone, teams, fields (1–4), match duration, tie-break rules, and tournament format in one JSON file — then run `npm run generate:tournament` to build the schedule and database seed automatically.
- **4 Built-in Tournament Formats:**
  - `full_8_team_bracket` — 2×4 groups → Quarterfinals (all 8 teams) → Semifinals (1–4 & 5–8) → Placement matches (1st–8th)
  - `top4_semifinals` — 2 groups → Semifinals (top 2 per group) + lower direct placements + Final & 3rd place
  - `direct_placement` — 2 equal groups → Direct cross-group placement matches (`1A–1B` Final, `2A–2B` 3rd, …)
  - `league_only` — 1 group (or 2 independent groups) round-robin league; Playoffs tab hides automatically
- **Bilingual UI (English & German):** Configurable default language plus a live `EN / DE` switcher in the header.
- **Coach-Friendly Mobile UX:** Direct numeric score entry (e.g. type `14` on phone keypad) + large `−` / `+` buttons, mandatory *"Are you sure?"* confirmation on every save, one-tap result cancellation/correction, and post-whistle pinning of unscored games.
- **Zero-Guess Tie-Breaking:** Configurable standings order (`Points → GD → GF → Head-to-Head mini-table → Manual Rock-Paper-Scissors / Draw`). Complete ties never sort silently alphabetically; affected knockout slots wait for an explicit organizer decision.
- **Knockout Tie-Breaks:** Supports Golden Goal, Rock-Paper-Scissors, and Penalty Shootout — with an optional automatic `+1` tie-break goal rule (while preserving regular-time scores so re-editing never double-adds).

---

## Architecture

```mermaid
flowchart LR
    subgraph Client["Mobile-First React PWA"]
        UI["Live · Schedule · Groups · Playoffs\nEN / DE · Dynamic Club Theme"]
        Clock["Zoned Schedule Clock\nAuto-active & post-whistle slots"]
        Poll["Conditional ETag Polling (5s)\nIf-None-Match → 304"]
    end

    subgraph Edge["Cloudflare Pages + Advanced Mode Worker"]
        CDN["Pages CDN (Static Shell & Assets)"]
        API["_worker.js (Hono + Zod)\nPublic · Auth · Admin API"]
        Engine["shared/tournament-engine\nPure Standings · Bracket · Generator"]
    end

    subgraph Data["Cloudflare D1 (SQLite)"]
        DB[("SQLite DB\nmatches · teams · groups · dependencies\nsessions · audit_logs · tx_guard")]
    end

    UI -->|"GET / (SPA)"| CDN
    Poll -->|"GET /api/tournament"| API
    UI -->|"POST /api/auth/* · PATCH /api/admin/*"| API
    API --> Engine
    API -->|"Atomic db.batch() + tx_guard"| DB
```

### Engineering Highlights
- **Concurrency & Optimistic Locking:** Every match carries an integer `version` (`409 MATCH_VERSION_CONFLICT` if two coaches edit the same game simultaneously). Multi-statement D1 writes use a `tx_guard` `CHECK(ok = 1)` gate inside `db.batch()` for atomic rollbacks and transparent auto-retry when coaches save Field 1 and Field 2 in the same millisecond.
- **Downstream Knockout Protection:** Correcting an earlier group or playoff result never silently overwrites already played downstream matches — affected games are flagged (`needs_review`) with a one-tap *Reset & Sync Teams* action, and self-heal automatically if reverted.
- **Security Without User Accounts:** Shared coach password verified server-side via Web Crypto `PBKDF2-SHA256` (100,000 iterations, constant-time compare). Server-side D1 sessions with `HttpOnly; Secure; SameSite=Lax` cookies bound to a password fingerprint (rotating the password secret immediately invalidates old sessions), CSRF `Origin` + `X-Requested-With` enforcement, and gym-Wi-Fi-safe sliding-window rate limiting.
- **Lightweight Live Updates:** Monotonic `state_version` + `ETag` `304 Not Modified` polling every 5 seconds (auto-paused when tab is hidden) — resilient on unstable indoor mobile networks without Durable Objects overhead.

---

## Quick Start (Local Development)

### Prerequisites
- Node.js ≥ 20, npm ≥ 10

### 1. Clone & install
```bash
git clone https://github.com/eagorbunov/football-cup-template.git
cd football-cup-template
npm install
```

### 2. Customize your tournament
Edit [tournament.config.json](tournament.config.json) (or copy one of the presets in [`examples/`](examples/)) and optionally replace `public/icons/club-logo.svg` with your club's SVG logo:

```bash
# Example: try the 6-team single-table league preset
cp examples/league-6-teams.config.json tournament.config.json

# Generate migrations/0002_seed_tournament.sql from tournament.config.json
npm run generate:tournament
```

### 3. Configure local coach password & database
```bash
# 1. Generate a PBKDF2 password hash
npm run hash-password -- "demo2026"

# 2. Copy .dev.vars.example to .dev.vars and paste the generated hash + a random SESSION_SECRET
cp .dev.vars.example .dev.vars

# 3. Initialize local Cloudflare D1 database
npm run db:migrate:local

# 4. Start frontend + Worker API + local D1
npm run dev
```

Open `http://localhost:5173/`. Sign in via **Coach** with your local password to test score entry and the DEV-only simulation controls (*Empty*, *After Groups*, *Full Cup*).

You can also preview matchday schedule auto-highlighting locally before event day by adding `?previewTime=14:48` or `?previewTime=14:54` to the URL in development mode.

---

## Customization Reference (`tournament.config.json`)

| Section | Options |
|---|---|
| **Branding** | `name`, `organizer`, `category`, `eventDate` (`YYYY-MM-DD`), `timezone` (IANA, e.g. `Europe/Berlin`), `venue`, `language` (`"en"` \| `"de"`) |
| **Theme** | `theme.primaryColor` (hex), `theme.accentColor` (hex), `theme.logoPath` (default `/icons/club-logo.svg`), `theme.introAnimation` (`true` \| `false`) |
| **Schedule** | `arrivalTime`, `firstKickOff`, `matchDurationMinutes`, `changeoverMinutes`, `fields` (`1–4`), `groupStageBreakMinutes`, `prePlacementBreakMinutes`, `awardCeremonyMinutes` |
| **Format** | `knockoutFormat`: `"full_8_team_bracket"` \| `"top4_semifinals"` \| `"direct_placement"` \| `"league_only"` |
| **Rules** | `points` (`win`/`draw`/`loss`), `groupTieBreakFinalMethod` (`"ROCK_PAPER_SCISSORS"` \| `"DRAW"`), `knockoutTieBreakMethods` (`"GOLDEN_GOAL"`, `"ROCK_PAPER_SCISSORS"`, `"PENALTIES"`), `knockoutTieBreakBonusGoal` (`0` \| `1`) |

**Ready-made color presets:**
- Navy & Red: `#0B1F3A` / `#D6001C`
- Forest Green & Emerald: `#14532D` / `#16A34A`
- Royal Blue & Gold: `#1E3A8A` / `#D97706`
- Charcoal & Yellow: `#18181B` / `#EAB308`

---

## Self-Service Deployment (Free on Cloudflare)

See **[DEPLOYMENT.md](DEPLOYMENT.md)** for the complete 5-minute step-by-step guide to deploying your own live URL (`https://<your-cup>.pages.dev`) on Cloudflare Pages + D1, rotating the coach password, and resetting test scores before match day.

---

## Testing & Verification

```bash
npm run typecheck   # Strict TypeScript check (frontend + worker + shared engine)
npm test            # Vitest unit tests covering all 4 formats, tie-breakers & conflict guards
npm run build       # Production client SPA + Cloudflare Worker bundle
```

---

## License & Non-Commercial Notice

Released under the [MIT License](LICENSE) by [eagorbunov](https://github.com/eagorbunov).  
This is a **free, non-commercial open-source project** built for community youth football and portfolio demonstration purposes, provided *"AS IS"* without warranty. Clubs deploying their own public instance are responsible for adding any local legal notice (e.g. club *Impressum*) if required in their jurisdiction.
