import { useState } from "react";
import { EVENT_COLUMNS } from "../hooks/useEvents";
import { SCORE_TYPES } from "../lib/scoring";
import { supabase } from "../lib/supabase";
import { toLocalInput } from "../lib/time";
import type { ChallengeEvent, ScoreType } from "../lib/types";
import styles from "./EventForm.module.css";

type Props = {
  event?: ChallengeEvent;
  preset?: { name: string; score_type: ScoreType }; // a new event starting from the wheel's pick
  onCancel: () => void;
  onSaved: (id: number) => void;
};

const HOUR = 3600 * 1000;
const DURATIONS = [
  { hours: 0.5, label: "30 minutes" },
  { hours: 1, label: "1 hour" },
  { hours: 3, label: "3 hours" },
  { hours: 24, label: "1 day" },
  { hours: 48, label: "2 days" },
];

// The last day of this month at 6 pm, or of next month when that's less than a week away.
function defaultStart() {
  const now = new Date();
  const endOfMonth = (offset: number) => new Date(now.getFullYear(), now.getMonth() + 1 + offset, 0, 18);
  const thisMonth = endOfMonth(0);
  return thisMonth.getTime() - now.getTime() > 7 * 24 * HOUR ? thisMonth : endOfMonth(1);
}

// Creates an event, or edits one that hasn't started.
export function EventForm({ event, preset, onCancel, onSaved }: Props) {
  const [name, setName] = useState(event?.name ?? preset?.name ?? "");
  const [rules, setRules] = useState(event?.rules ?? "");
  const [scoreType, setScoreType] = useState<ScoreType>(event?.score_type ?? preset?.score_type ?? "reps");
  const [start, setStart] = useState(() => toLocalInput(event ? new Date(event.starts_at) : defaultStart()));
  const [hours, setHours] = useState(event ? (Date.parse(event.ends_at) - Date.parse(event.starts_at)) / HOUR : 24);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const startsAt = new Date(start);
    if (startsAt.getTime() <= Date.now()) return setError("Pick a start time in the future.");
    setBusy(true);
    const row = {
      name: name.trim(),
      rules: rules.trim(),
      score_type: scoreType,
      starts_at: startsAt.toISOString(),
      ends_at: new Date(startsAt.getTime() + hours * HOUR).toISOString(),
    };
    const table = supabase.from("events");
    const { data, error } = await (event ? table.update(row).eq("id", event.id) : table.insert(row)).select(EVENT_COLUMNS).single();
    setBusy(false);
    if (error) setError(error.message);
    else onSaved((data as ChallengeEvent).id);
  };

  return (
    <main className="page">
      <h1 className="title">{event ? "Edit event" : "New event"}</h1>
      <form onSubmit={save} className="form">
        <label>
          <span className="label">What's the challenge?</span>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Jumping event" required pattern=".*\S.*" maxLength={60} />
        </label>
        <fieldset className={styles.types}>
          <legend className="label">Who wins?</legend>
          {Object.entries(SCORE_TYPES).map(([type, { label, hint }]) => (
            <label key={type} className={styles.type}>
              <input type="radio" name="score" checked={scoreType === type} onChange={() => setScoreType(type as ScoreType)} />
              <span><strong>{label}</strong> {hint}</span>
            </label>
          ))}
        </fieldset>
        <label>
          <span className="label">Rules (optional)</span>
          <textarea className="input" rows={3} value={rules} onChange={(e) => setRules(e.target.value)} placeholder="Standing jump, both feet, 3 tries" maxLength={1000} />
        </label>
        <label>
          <span className="label">Event starts</span>
          <input className="input" type="datetime-local" value={start} onChange={(e) => setStart(e.target.value)} required />
        </label>
        <label>
          <span className="label">How long it lasts</span>
          <select className="input" value={hours} onChange={(e) => setHours(Number(e.target.value))}>
            {DURATIONS.map((d) => <option key={d.hours} value={d.hours}>{d.label}</option>)}
          </select>
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn btn-wide" disabled={busy}>{busy ? "Saving…" : event ? "Save changes" : "Create event"}</button>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>
      </form>
    </main>
  );
}
