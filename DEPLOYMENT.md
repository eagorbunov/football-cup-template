# Deployment Guide — Cloudflare Pages + D1 (Free Tier)

Deploy your own live tournament URL (`https://<your-cup-name>.pages.dev`) in about 5 minutes using Cloudflare's free tier.

> **Security Note:** Never commit `.dev.vars`, plaintext passwords, or session secrets to Git. Your production coach password hash and session signing key are stored exclusively inside Cloudflare Secrets.

---

## Step 1 — Customize Your Tournament & Generate Seed SQL

1. Edit `tournament.config.json` with your tournament name, colors, teams, schedule, and format (`full_8_team_bracket`, `top4_semifinals`, `direct_placement`, or `league_only`).
2. *(Optional)* Replace `public/icons/club-logo.svg` with your club's SVG logo.
3. Generate the database seed file:
   ```bash
   npm install
   npm run generate:tournament
   ```

---

## Step 2 — Log In to Cloudflare & Create a D1 Database

1. Log in to Wrangler (opens your browser):
   ```bash
   npx wrangler login
   ```
2. Create your D1 SQLite database (choose a region near your venue, e.g. `--location=weur` for Europe or `--location=enam` for Eastern North America):
   ```bash
   npx wrangler d1 create football-cup-db --location=weur
   ```
3. Copy the printed `database_id` UUID and paste it into `wrangler.jsonc` under `d1_databases[0].database_id` (replacing `00000000-0000-0000-0000-000000000000`).

---

## Step 3 — Apply Migrations & Seed Your Remote Database

```bash
npm run db:migrate:prod
```

This creates all tables and loads your teams, groups, schedule, and knockout bracket dependencies into Cloudflare D1.

---

## Step 4 — Deploy to Cloudflare Pages

Pick a unique project name (this becomes `https://<project-name>.pages.dev`):

```bash
PAGES_PROJECT_NAME=my-youth-cup-2026 npm run deploy:pages
```

When prompted `Create a new project?` press **Y** and accept `main` as the production branch.

---

## Step 5 — Set Your Coach Password & Session Secret

1. Generate the PBKDF2 password hash for the shared coach password you want to use on tournament day:
   ```bash
   npm run hash-password -- "YourCoachPassword2026"
   ```
2. Upload the generated `pbkdf2_sha256$...` hash as `COACH_PASSWORD_HASH`:
   ```bash
   npx wrangler pages secret put COACH_PASSWORD_HASH --project-name=my-youth-cup-2026
   ```
3. Generate a random 32-byte session signing key (`openssl rand -hex 32`) and upload it as `SESSION_SECRET`:
   ```bash
   openssl rand -hex 32
   npx wrangler pages secret put SESSION_SECRET --project-name=my-youth-cup-2026
   ```
4. **Re-deploy once** so Cloudflare Pages activates the newly added secrets on production:
   ```bash
   PAGES_PROJECT_NAME=my-youth-cup-2026 npm run deploy:pages
   ```

Your site is now live at **`https://my-youth-cup-2026.pages.dev`**!

---

## Rotating the Shared Coach Password

If you need to change the coach password at any time:

```bash
npm run hash-password -- "NewCoachPassword"
npx wrangler pages secret put COACH_PASSWORD_HASH --project-name=my-youth-cup-2026
PAGES_PROJECT_NAME=my-youth-cup-2026 npm run deploy:pages
```

All existing coach sessions are automatically invalidated immediately because each session stores a cryptographic fingerprint of the previous password hash.

---

## Resetting Test Scores Before Match Day

To clear all test scores while keeping your teams, groups, and match schedule intact:

```bash
npx wrangler d1 execute football-cup-db --remote --command "
  DELETE FROM group_tie_break_overrides;
  DELETE FROM audit_logs;
  UPDATE matches
  SET score_a = NULL,
      score_b = NULL,
      regular_score_a = NULL,
      regular_score_b = NULL,
      status = 'UPCOMING',
      winner_team_id = NULL,
      tie_break_method = NULL,
      tie_break_winner_id = NULL,
      needs_review = 0,
      review_reason = NULL,
      team_a_id = CASE WHEN stage = 'GROUP' THEN team_a_id ELSE NULL END,
      team_b_id = CASE WHEN stage = 'GROUP' THEN team_b_id ELSE NULL END,
      version = version + 1;
  UPDATE tournaments SET state_version = state_version + 1;
"
```

---

## Updating Your Tournament Structure Later

If you change teams or the tournament format in `tournament.config.json` before the event:
1. Run `npm run generate:tournament`
2. Wipe the remote tables (`DELETE FROM tournaments;`) or create a fresh D1 database
3. Run `npm run db:migrate:prod` and re-deploy.
