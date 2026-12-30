-- Youth Football Tournament App — Initial Schema (Cloudflare D1 / SQLite)

CREATE TABLE IF NOT EXISTS tournaments (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  organizer TEXT NOT NULL,
  event_date TEXT NOT NULL,
  venue TEXT NOT NULL,
  config_json TEXT NOT NULL,
  state_version INTEGER NOT NULL DEFAULT 1,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS groups (
  id TEXT PRIMARY KEY,
  tournament_id TEXT NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  display_order INTEGER NOT NULL,
  UNIQUE (tournament_id, code)
);

CREATE TABLE IF NOT EXISTS teams (
  id TEXT PRIMARY KEY,
  tournament_id TEXT NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  group_id TEXT NOT NULL REFERENCES groups(id),
  name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  seed_order INTEGER NOT NULL,
  UNIQUE (tournament_id, name)
);

CREATE TABLE IF NOT EXISTS matches (
  id TEXT PRIMARY KEY,
  tournament_id TEXT NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  stage TEXT NOT NULL CHECK (stage IN ('GROUP', 'QUARTERFINAL', 'SEMIFINAL', 'PLACEMENT')),
  round_number INTEGER NOT NULL,
  group_id TEXT REFERENCES groups(id),
  placement_label TEXT,
  placement_winner_rank INTEGER,
  placement_loser_rank INTEGER,
  field INTEGER NOT NULL CHECK (field BETWEEN 1 AND 4),
  scheduled_time TEXT NOT NULL,
  scheduled_end_time TEXT NOT NULL,
  display_order INTEGER NOT NULL,

  team_a_id TEXT REFERENCES teams(id),
  team_b_id TEXT REFERENCES teams(id),

  score_a INTEGER CHECK (score_a IS NULL OR (score_a >= 0 AND score_a <= 100)),
  score_b INTEGER CHECK (score_b IS NULL OR (score_b >= 0 AND score_b <= 100)),

  regular_score_a INTEGER CHECK (regular_score_a IS NULL OR (regular_score_a >= 0 AND regular_score_a <= 99)),
  regular_score_b INTEGER CHECK (regular_score_b IS NULL OR (regular_score_b >= 0 AND regular_score_b <= 99)),

  status TEXT NOT NULL DEFAULT 'UPCOMING' CHECK (status IN ('UPCOMING', 'LIVE', 'FINISHED')),

  winner_team_id TEXT REFERENCES teams(id),
  tie_break_method TEXT CHECK (tie_break_method IS NULL OR tie_break_method IN ('GOLDEN_GOAL', 'ROCK_PAPER_SCISSORS', 'PENALTIES')),
  tie_break_winner_id TEXT REFERENCES teams(id),

  needs_review INTEGER NOT NULL DEFAULT 0 CHECK (needs_review IN (0, 1)),
  review_reason TEXT,

  version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,

  UNIQUE (tournament_id, code),
  CHECK (winner_team_id IS NULL OR winner_team_id = team_a_id OR winner_team_id = team_b_id),
  CHECK (tie_break_winner_id IS NULL OR tie_break_winner_id = team_a_id OR tie_break_winner_id = team_b_id)
);

CREATE TABLE IF NOT EXISTS match_dependencies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  match_id TEXT NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
  slot TEXT NOT NULL CHECK (slot IN ('A', 'B')),
  source_type TEXT NOT NULL CHECK (source_type IN ('GROUP_RANK', 'MATCH_WINNER', 'MATCH_LOSER')),
  source_group_id TEXT REFERENCES groups(id),
  source_rank INTEGER CHECK (source_rank BETWEEN 1 AND 10),
  source_match_id TEXT REFERENCES matches(id),
  placeholder_label TEXT NOT NULL,
  UNIQUE (match_id, slot),
  CHECK (
    (source_type = 'GROUP_RANK' AND source_group_id IS NOT NULL AND source_rank IS NOT NULL AND source_match_id IS NULL)
    OR
    (source_type IN ('MATCH_WINNER', 'MATCH_LOSER') AND source_match_id IS NOT NULL AND source_group_id IS NULL AND source_rank IS NULL)
  )
);

CREATE TABLE IF NOT EXISTS group_tie_break_overrides (
  group_id TEXT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  team_id TEXT NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  manual_priority INTEGER NOT NULL,
  note TEXT,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (group_id, team_id)
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  tournament_id TEXT NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('MATCH', 'GROUP_TIE_BREAK')),
  match_id TEXT REFERENCES matches(id),
  action TEXT NOT NULL,
  previous_value TEXT,
  new_value TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  password_fingerprint TEXT NOT NULL,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS auth_rate_limits (
  ip_hash TEXT PRIMARY KEY,
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  window_started_at TEXT NOT NULL,
  blocked_until TEXT
);

CREATE TABLE IF NOT EXISTS tx_guard (
  ok INTEGER NOT NULL CHECK (ok = 1)
);

CREATE INDEX IF NOT EXISTS idx_matches_tournament_order ON matches(tournament_id, display_order);
CREATE INDEX IF NOT EXISTS idx_matches_stage_status ON matches(stage, status);
CREATE INDEX IF NOT EXISTS idx_deps_source_match ON match_dependencies(source_match_id);
CREATE INDEX IF NOT EXISTS idx_deps_source_group ON match_dependencies(source_group_id);
CREATE INDEX IF NOT EXISTS idx_audit_match ON audit_logs(match_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires_at);
