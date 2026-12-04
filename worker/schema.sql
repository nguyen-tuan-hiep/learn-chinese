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

-- When each space last synced (push or pull), so a space nobody has used for 15 days can be dropped (see `scheduled`).
CREATE TABLE IF NOT EXISTS spaces (
  space   TEXT PRIMARY KEY,
  seen_at INTEGER NOT NULL
);
-- The highest seq ever handed out, so dropping a space never hands out a seq a device's cursor is already past.
CREATE TABLE IF NOT EXISTS meta (
  k TEXT PRIMARY KEY,
  v INTEGER NOT NULL
);
