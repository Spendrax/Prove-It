import { useCallback, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";
import type { ChallengeEvent } from "../lib/types";

export const EVENT_COLUMNS = "id, created_by, name, rules, score_type, starts_at, ends_at, invite_code, created_at";

// Every event I'm in, the latest first.
export function useEvents() {
  const [events, setEvents] = useState<ChallengeEvent[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const { data, error } = await supabase.from("events").select(EVENT_COLUMNS).order("starts_at", { ascending: false });
    setError(error?.message ?? null);
    if (data) setEvents(data as ChallengeEvent[]);
  }, []);

  useEffect(() => void reload(), [reload]);
  return { events, error, reload };
}
