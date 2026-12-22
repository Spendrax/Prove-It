import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { removeExpiredClips } from "../lib/clips";
import type { ChallengeEvent, Clip, Comment, Idea, Member, Prediction, Reaction, Result, TrainingLog } from "../lib/types";
import { EVENT_COLUMNS } from "./useEvents";

export type EventData = {
  event: ChallengeEvent;
  members: Member[];
  clips: Clip[];
  results: Result[];
  reactions: Reaction[];
  comments: Comment[];
  logs: TrainingLog[];
  predictions: Prediction[];
  ideas: Idea[];
  attempts: { done: number; total: number };
};

// One event with everything on its page. Results and other people's picks only
// come back once the database lets this person see them.
// shortcut: refreshes when you come back to the app, add Supabase realtime if people want it live
export function useEvent(id: number) {
  const [data, setData] = useState<EventData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const replies = await Promise.all([
      supabase.from("events").select(EVENT_COLUMNS).eq("id", id).single(),
      supabase.from("event_members").select("profiles(id, display_name)").eq("event_id", id),
      supabase.from("clips").select("id, user_id, path, caption, created_at").eq("event_id", id).order("created_at", { ascending: false }),
      supabase.from("results").select("id, user_id, score, video_path, witness_id, confirmed_at").eq("event_id", id),
      supabase.from("reactions").select("clip_id, user_id, emoji").eq("event_id", id),
      supabase.from("comments").select("id, clip_id, user_id, body, created_at").eq("event_id", id).order("created_at"),
      supabase.from("training_logs").select("user_id, day").eq("event_id", id),
      supabase.from("predictions").select("user_id, pick_id").eq("event_id", id),
      supabase.from("challenge_ideas").select("id, user_id, name, score_type, picked").eq("event_id", id).order("created_at"),
      supabase.rpc("attempts_in", { p_event: id }).single(),
    ] as const);
    const failed = replies.find((r) => r.error)?.error;
    setError(failed?.message ?? null);
    if (failed) return;
    const [event, members, clips, results, reactions, comments, logs, predictions, ideas, attempts] = replies;
    const challenge = event.data as ChallengeEvent;
    setData({
      event: challenge,
      members: (members.data as unknown as { profiles: Member }[]).map((m) => m.profiles),
      clips: await removeExpiredClips(challenge, clips.data as Clip[]),
      results: results.data as Result[],
      reactions: reactions.data as Reaction[],
      comments: comments.data as Comment[],
      logs: logs.data as TrainingLog[],
      predictions: predictions.data as Prediction[],
      ideas: ideas.data as Idea[],
      attempts: attempts.data as { done: number; total: number },
    });
  }, [id]);

  useEffect(() => {
    void reload();
    const onVisible = () => document.visibilityState === "visible" && void reload();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [reload]);

  return { data, error, reload };
}
