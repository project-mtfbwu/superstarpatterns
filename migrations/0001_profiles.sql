-- One row per signed-in person (Cloudflare Access email). `data` is the app state (ssp.v1 shape) as JSON.
CREATE TABLE IF NOT EXISTS profiles (
  email      TEXT PRIMARY KEY,
  name       TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  data       TEXT,
  data_at    INTEGER NOT NULL DEFAULT 0
);
