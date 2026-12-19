import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import { removeExpiredClips } from "../lib/clips";
import type { ChallengeEvent, Clip, Member, Result } from "../lib/types";
import { EVENT_COLUMNS } from "./useEvents";

export type EventData = { event: ChallengeEvent; members: Member[]; clips: Clip[]; results: Result[] };

// One event with its people, training clips and results.
// shortcut: refreshes when you come back to the app, add Supabase realtime if people want it live
export function useEvent(id: number) {
  const [data, setData] = useState<EventData | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const [event, members, clips, results] = await Promise.all([
      supabase.from("events").select(EVENT_COLUMNS).eq("id", id).single(),
      supabase.from("event_members").select("profiles(id, display_name)").eq("event_id", id),
      supabase.from("clips").select("id, user_id, path, caption, created_at").eq("event_id", id).order("created_at", { ascending: false }),
      supabase.from("results").select("id, user_id, score, video_path, witness_id, confirmed_at").eq("event_id", id),
    ]);
    const failed = event.error ?? members.error ?? clips.error ?? results.error;
    setError(failed?.message ?? null);
    if (failed) return;
    const challenge = event.data as ChallengeEvent;
    setData({
      event: challenge,
      members: (members.data as unknown as { profiles: Member }[]).map((m) => m.profiles),
      clips: await removeExpiredClips(challenge, clips.data as Clip[]),
      results: results.data as Result[],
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
