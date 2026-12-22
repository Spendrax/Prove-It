import type { Clip, Prediction, Reaction, Result, TrainingLog } from "./types.ts";

export type Award = { title: string; userIds: string[]; detail: string };
type Ranked = (Result & { place: number })[];

const tally = (ids: string[]) =>
  ids.reduce<Record<string, number>>((counts, id) => ({ ...counts, [id]: (counts[id] ?? 0) + 1 }), {});

// Everyone tied for the top count, if it's above zero.
function leaders(counts: Record<string, number>) {
  const best = Math.max(0, ...Object.values(counts));
  const userIds = Object.keys(counts).reduce<string[]>((ids, id) => (counts[id] === best ? [...ids, id] : ids), []);
  return { best, userIds: best > 0 ? userIds : [] };
}

export function awards(input: { ranked: Ranked; logs: TrainingLog[]; clips: Clip[]; reactions: Reaction[]; predictions: Prediction[] }): Award[] {
  const { ranked, logs, clips, reactions, predictions } = input;
  const list: Award[] = [];

  const worker = leaders(tally(logs.map((l) => l.user_id)));
  if (worker.best) list.push({ title: "Hardest worker", userIds: worker.userIds, detail: `${worker.best} training ${worker.best === 1 ? "day" : "days"}` });

  const poster = leaders(tally(clips.map((c) => c.user_id)));
  if (poster.best) list.push({ title: "Most clips", userIds: poster.userIds, detail: `${poster.best} ${poster.best === 1 ? "clip" : "clips"} posted` });

  const owner = Object.fromEntries(clips.map((c) => [c.id, c.user_id]));
  const laughs = reactions.reduce<string[]>((ids, r) => (r.emoji === "laugh" && owner[r.clip_id] ? [...ids, String(r.clip_id)] : ids), []);
  const funniest = leaders(tally(laughs));
  if (funniest.best) {
    const userIds = [...new Set(funniest.userIds.map((clipId) => owner[clipId]))];
    list.push({ title: "Funniest clip", userIds, detail: `${funniest.best} 😂` });
  }

  const winners = new Set(ranked.reduce<string[]>((ids, r) => (r.place === 1 ? [...ids, r.user_id] : ids), []));
  const called = predictions.reduce<string[]>((ids, p) => (winners.has(p.pick_id) ? [...ids, p.user_id] : ids), []);
  if (called.length) list.push({ title: "Called it", userIds: called, detail: "Picked the winner" });

  const lastPlace = ranked.at(-1)?.place;
  if (ranked.length > 1 && lastPlace && lastPlace > 1) {
    const userIds = ranked.reduce<string[]>((ids, r) => (r.place === lastPlace ? [...ids, r.user_id] : ids), []);
    list.push({ title: "Last place", userIds, detail: "The group picks your dare" });
  }
  return list;
}
