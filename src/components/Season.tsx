import { useEffect, useState } from "react";
import { seasonTable, type SeasonRow } from "../lib/season";
import { supabase } from "../lib/supabase";
import type { ChallengeEvent, Result } from "../lib/types";
import styles from "./Season.module.css";

const GRACE = 15 * 60 * 1000; // results unlock 15 minutes after the end at the latest

// This year's points across every finished event you were in.
export function Season({ events }: { events: ChallengeEvent[] }) {
  const year = new Date().getFullYear();
  const [rows, setRows] = useState<(SeasonRow & { name: string })[]>([]);

  useEffect(() => {
    const finished = events.reduce<ChallengeEvent[]>(
      (list, e) => (new Date(e.starts_at).getFullYear() === year && Date.parse(e.ends_at) + GRACE < Date.now() ? [...list, e] : list),
      [],
    );
    if (!finished.length) return setRows([]);
    void (async () => {
      const [results, people] = await Promise.all([
        supabase.from("results").select("id, event_id, user_id, score, video_path, witness_id, confirmed_at").in("event_id", finished.map((e) => e.id)),
        supabase.from("profiles").select("id, display_name"),
      ]);
      if (results.error || people.error) return;
      const names = Object.fromEntries((people.data ?? []).map((p) => [p.id, p.display_name as string]));
      setRows(seasonTable(finished, results.data as (Result & { event_id: number })[]).map((r) => ({ ...r, name: names[r.user_id] ?? "?" })));
    })();
  }, [events, year]);

  if (!rows.length) return null;
  return (
    <section className="section">
      <h2 className="heading">{year} season</h2>
      <ol className={`frame ${styles.table}`}>
        {rows.map((r, i) => (
          <li key={r.user_id}>
            <span className={styles.place}>{i + 1}</span>
            <span className={styles.who}><b>{r.name}</b><small>{r.events} {r.events === 1 ? "event" : "events"}{r.wins > 0 && `, ${r.wins} 🏆`}</small></span>
            <span className={styles.points}>{r.points} pts</span>
          </li>
        ))}
      </ol>
      <p className="hint">1st 10 points, 2nd 8, 3rd 6, then 4, 3, 2, and 1 for every other proven result.</p>
    </section>
  );
}
