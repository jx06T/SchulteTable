CREATE TABLE shared_results (
  id TEXT PRIMARY KEY NOT NULL,
  payload TEXT NOT NULL UNIQUE,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;
