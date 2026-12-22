import { rank } from "./scoring.ts";
import type { ChallengeEvent, Result } from "./types.ts";

// 1st gets 10, 2nd 8, 3rd 6, then 4, 3, 2, and 1 for every other proven result.
const POINTS = [10, 8, 6, 4, 3, 2];
export const pointsFor = (place: number) => POINTS[place - 1] ?? 1;

export type SeasonRow = { user_id: string; points: number; events: number; wins: number };

export function seasonTable(events: Pick<ChallengeEvent, "id" | "score_type">[], results: (Result & { event_id: number })[]) {
  const byEvent = results.reduce<Record<number, Result[]>>((groups, r) => ({ ...groups, [r.event_id]: [...(groups[r.event_id] ?? []), r] }), {});
  const rows = events.reduce<Record<string, SeasonRow>>((table, event) => {
    for (const r of rank(byEvent[event.id] ?? [], event.score_type)) {
      const row = table[r.user_id] ?? { user_id: r.user_id, points: 0, events: 0, wins: 0 };
      table[r.user_id] = { ...row, points: row.points + pointsFor(r.place), events: row.events + 1, wins: row.wins + (r.place === 1 ? 1 : 0) };
    }
    return table;
  }, {});
  return Object.values(rows).sort((a, b) => b.points - a.points || b.wins - a.wins);
}
