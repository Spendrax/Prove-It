export type ScoreType = "reps" | "distance" | "longest" | "fastest";

export type ChallengeEvent = {
  id: number;
  created_by: string;
  name: string;
  rules: string;
  score_type: ScoreType;
  starts_at: string;
  ends_at: string;
  invite_code: string;
  created_at: string;
};
export type Member = { id: string; display_name: string };
export type Clip = { id: number; user_id: string; path: string; caption: string; created_at: string };
export type Result = {
  id: number;
  user_id: string;
  score: number;
  video_path: string | null;
  witness_id: string | null;
  confirmed_at: string | null;
};
export type Emoji = "fire" | "laugh" | "strong";
export type Reaction = { clip_id: number; user_id: string; emoji: Emoji };
export type Comment = { id: number; clip_id: number | null; user_id: string; body: string; created_at: string };
export type TrainingLog = { user_id: string; day: string };
export type Prediction = { user_id: string; pick_id: string };
export type Idea = { id: number; user_id: string; name: string; score_type: ScoreType; picked: boolean };
