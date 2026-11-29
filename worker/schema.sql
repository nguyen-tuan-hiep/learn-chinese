-- One row per synced record. `space` is the SHA-256 of a Sync Key, so the key itself is never stored.
CREATE TABLE IF NOT EXISTS records (
  space      TEXT NOT NULL,
  kind       TEXT NOT NULL,
  id         TEXT NOT NULL,
  data       TEXT,
  updated_at INTEGER NOT NULL,
  deleted    INTEGER NOT NULL DEFAULT 0,
  device     TEXT NOT NULL,
  seq        INTEGER NOT NULL,
  PRIMARY KEY (space, kind, id)
);
CREATE INDEX IF NOT EXISTS records_pull ON records (space, seq);
CREATE INDEX IF NOT EXISTS records_seq ON records (seq);
