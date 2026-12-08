CREATE TABLE players (
  id TEXT PRIMARY KEY NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,
  nickname TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  top_ten_board TEXT,
  top_ten_at INTEGER
) STRICT;

CREATE TABLE ranked_rounds (
  id TEXT PRIMARY KEY NOT NULL,
  player_id TEXT NOT NULL REFERENCES players(id),
  request_key TEXT NOT NULL,
  board_key TEXT NOT NULL,
  seed INTEGER NOT NULL CHECK (seed BETWEEN 0 AND 4294967295),
  layout_version INTEGER NOT NULL,
  time_limit_ms INTEGER NOT NULL,
  opened_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','accepted','review','revoked')),
  finished_at INTEGER,
  elapsed_ms INTEGER,
  score_ds INTEGER,
  errors INTEGER,
  submission_hash TEXT,
  UNIQUE(player_id, request_key),
  CHECK(status = 'open' OR (
    finished_at IS NOT NULL AND elapsed_ms IS NOT NULL AND score_ds IS NOT NULL
    AND errors IS NOT NULL AND submission_hash IS NOT NULL
  ))
) STRICT;

CREATE INDEX ranked_rounds_expiry ON ranked_rounds(expires_at) WHERE status = 'open';
CREATE INDEX ranked_rounds_player_history ON ranked_rounds(player_id, board_key, finished_at DESC);
CREATE INDEX ranked_rounds_valid_best ON ranked_rounds(player_id, board_key, score_ds, finished_at, id) WHERE status = 'accepted';

CREATE TABLE player_bests (
  board_key TEXT NOT NULL,
  player_id TEXT NOT NULL REFERENCES players(id),
  round_id TEXT NOT NULL REFERENCES ranked_rounds(id),
  score_ds INTEGER NOT NULL,
  PRIMARY KEY(board_key, player_id)
) STRICT;

CREATE INDEX player_bests_board_score ON player_bests(board_key, score_ds, player_id);

-- Maintains the best when an operator accepts a review or revokes a result.
CREATE TRIGGER ranked_rounds_after_review
AFTER UPDATE OF status ON ranked_rounds
WHEN OLD.status <> 'open' AND OLD.status <> NEW.status
BEGIN
  DELETE FROM player_bests
    WHERE board_key = NEW.board_key AND player_id = NEW.player_id AND round_id = NEW.id;
  INSERT INTO player_bests (board_key, player_id, round_id, score_ds)
    SELECT board_key, player_id, id, score_ds
    FROM ranked_rounds
    WHERE player_id = NEW.player_id AND board_key = NEW.board_key AND status = 'accepted'
    ORDER BY score_ds, finished_at, id LIMIT 1
    ON CONFLICT(board_key, player_id) DO UPDATE SET round_id = excluded.round_id, score_ds = excluded.score_ds
    WHERE excluded.score_ds < player_bests.score_ds;
END;
