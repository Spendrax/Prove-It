import type { ChallengeEvent } from "./types";

export type Phase = "training" | "live" | "over";

export function phase(event: ChallengeEvent, now: number): Phase {
  if (now < Date.parse(event.starts_at)) return "training";
  return now < Date.parse(event.ends_at) ? "live" : "over";
}

export function timeLeft(iso: string, now: number) {
  const mins = Math.max(0, Math.ceil((Date.parse(iso) - now) / 60_000));
  if (mins < 60) return `${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 48) return `${hours} h ${mins % 60} min`;
  return `${Math.floor(hours / 24)} days`;
}

export const formatDate = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });

// Value for <input type="datetime-local">, in the phone's own time zone.
export function toLocalInput(date: Date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}
