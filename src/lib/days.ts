import type { ChallengeEvent } from "./types.ts";

// Days are the phone's own calendar days, written "YYYY-MM-DD".
export function dayKey(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

// Every training day: from the day the event was made to the day it starts.
export function trainingDays(event: Pick<ChallengeEvent, "created_at" | "starts_at">) {
  const days: string[] = [];
  const day = new Date(event.created_at);
  const last = dayKey(new Date(event.starts_at));
  // shortcut: capped at 120 squares, enough for events planned up to 4 months ahead
  while (days.length < 120 && dayKey(day) <= last) {
    days.push(dayKey(day));
    day.setDate(day.getDate() + 1);
  }
  return days;
}

// Days in a row, counted back from today (or from yesterday if today isn't logged yet).
export function streak(logged: Set<string>, today: string) {
  const day = new Date(`${today}T12:00`);
  if (!logged.has(today)) day.setDate(day.getDate() - 1);
  let count = 0;
  while (logged.has(dayKey(day))) {
    count++;
    day.setDate(day.getDate() - 1);
  }
  return count;
}
