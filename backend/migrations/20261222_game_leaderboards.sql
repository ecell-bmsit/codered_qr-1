CREATE TABLE IF NOT EXISTS game_scores (
  participant_id uuid NOT NULL REFERENCES participants(id) ON DELETE CASCADE,
  game_id text NOT NULL CHECK (game_id IN ('snake','pong','bricks','dodge','memory')),
  score integer NOT NULL CHECK (score >= 0 AND score <= 1000000),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (participant_id, game_id)
);
CREATE INDEX IF NOT EXISTS game_scores_ranking ON game_scores(game_id, score DESC);
ALTER TABLE game_scores ENABLE ROW LEVEL SECURITY;
CREATE OR REPLACE FUNCTION submit_game_score(p_participant_id uuid, p_game_id text, p_score integer)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF p_game_id NOT IN ('snake','pong','bricks','dodge','memory') OR p_score < 0 OR p_score > 1000000 THEN
    RAISE EXCEPTION 'Invalid game score';
  END IF;
  INSERT INTO game_scores(participant_id,game_id,score) VALUES(p_participant_id,p_game_id,p_score)
  ON CONFLICT (participant_id,game_id) DO UPDATE SET score=excluded.score,updated_at=now()
  WHERE (p_game_id='memory' AND excluded.score<game_scores.score)
     OR (p_game_id<>'memory' AND excluded.score>game_scores.score);
END $$;
REVOKE ALL ON FUNCTION submit_game_score(uuid,text,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION submit_game_score(uuid,text,integer) TO service_role;
