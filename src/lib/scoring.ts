import type { Result, ScoreType } from "./types.ts";

export const SCORE_TYPES: Record<ScoreType, { label: string; hint: string }> = {
  reps: { label: "Most reps", hint: "Highest number wins" },
  distance: { label: "Farthest or highest", hint: "In metres, biggest wins" },
  longest: { label: "Longest time", hint: "Whoever holds on longest wins" },
  fastest: { label: "Fastest time", hint: "Shortest time wins" },
};

export const isTime = (type: ScoreType) => type === "longest" || type === "fastest";

// Times are stored in seconds.
export function formatScore(score: number, type: ScoreType) {
  if (type === "reps") return `${score} reps`;
  if (type === "distance") return `${score} m`;
  const tenths = Math.round(score * 10);
  const minutes = Math.floor(tenths / 600);
  const seconds = (tenths % 600) / 10;
  return minutes ? `${minutes} min ${seconds} s` : `${seconds} s`;
}

// A result counts with a video, or once the witness said they saw it.
export const counts = (r: Result) => r.video_path !== null || r.confirmed_at !== null;

// Best first. Equal scores share a place (1, 2, 2, 4). Results that don't count yet are left out.
export function rank(results: Result[], type: ScoreType): (Result & { place: number })[] {
  const direction = type === "fastest" ? 1 : -1;
  return results
    .filter(counts)
    .sort((a, b) => direction * (a.score - b.score))
    .reduce<(Result & { place: number })[]>((ranked, r, i) => {
      const previous = ranked[i - 1];
      ranked.push({ ...r, place: previous?.score === r.score ? previous.place : i + 1 });
      return ranked;
    }, []);
}
