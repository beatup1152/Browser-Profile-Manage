-- Clients whose accounts are managed through isolated profiles.
CREATE TABLE IF NOT EXISTS clients (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Operators permitted to launch sessions. Every launch is attributed to one of these.
CREATE TABLE IF NOT EXISTS operators (
  id    INTEGER PRIMARY KEY AUTOINCREMENT,
  name  TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE
);

-- One row per persistent Playwright userDataDir, one dir per client account.
CREATE TABLE IF NOT EXISTS profiles (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  client_id     INTEGER NOT NULL REFERENCES clients(id),
  user_data_dir TEXT NOT NULL UNIQUE,
  locale        TEXT,
  timezone_id   TEXT,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Proxy credentials at rest, encrypted with AES-256-GCM (see src/crypto.ts).
-- server/region are not secret; username/password are stored only as ciphertext + IV + auth tag.
CREATE TABLE IF NOT EXISTS proxies (
  id                    INTEGER PRIMARY KEY AUTOINCREMENT,
  region                TEXT NOT NULL,
  server                TEXT NOT NULL,
  username_ciphertext   BLOB NOT NULL,
  username_iv           BLOB NOT NULL,
  username_auth_tag     BLOB NOT NULL,
  password_ciphertext   BLOB NOT NULL,
  password_iv           BLOB NOT NULL,
  password_auth_tag     BLOB NOT NULL,
  created_at            TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS proxy_assignments (
  profile_id  INTEGER NOT NULL REFERENCES profiles(id),
  proxy_id    INTEGER NOT NULL REFERENCES proxies(id),
  assigned_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (profile_id, proxy_id)
);

-- Audit log: every launch of a profile, by whom, and how it ended.
CREATE TABLE IF NOT EXISTS sessions (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  profile_id  INTEGER NOT NULL REFERENCES profiles(id),
  operator_id INTEGER NOT NULL REFERENCES operators(id),
  started_at  TEXT NOT NULL DEFAULT (datetime('now')),
  ended_at    TEXT,
  status      TEXT NOT NULL DEFAULT 'running' CHECK (status IN ('running', 'completed', 'failed')),
  notes       TEXT
);

CREATE INDEX IF NOT EXISTS idx_sessions_profile_id  ON sessions(profile_id);
CREATE INDEX IF NOT EXISTS idx_sessions_operator_id ON sessions(operator_id);
CREATE INDEX IF NOT EXISTS idx_sessions_started_at  ON sessions(started_at);
