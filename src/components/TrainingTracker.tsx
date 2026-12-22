import { Check } from "lucide-react";
import { dayKey, streak, trainingDays } from "../lib/days";
import { supabase } from "../lib/supabase";
import { toast } from "../lib/toast";
import type { ChallengeEvent, Member, TrainingLog } from "../lib/types";
import styles from "./TrainingTracker.module.css";

type Props = { event: ChallengeEvent; members: Member[]; logs: TrainingLog[]; userId: string; now: number; onChange: () => void };

// One square per training day, a button to log today, and who has trained the most.
export function TrainingTracker({ event, members, logs, userId, now, onChange }: Props) {
  const days = trainingDays(event);
  const today = dayKey(new Date(now));
  const todayIndex = days.indexOf(today);
  const byUser = logs.reduce<Record<string, Set<string>>>((map, l) => {
    (map[l.user_id] ??= new Set()).add(l.day);
    return map;
  }, {});
  const mine = byUser[userId] ?? new Set<string>();
  const loggedToday = mine.has(today);

  const toggle = async () => {
    const table = supabase.from("training_logs");
    const { error } = loggedToday
      ? await table.delete().eq("event_id", event.id).eq("user_id", userId).eq("day", today)
      : await table.insert({ event_id: event.id, day: today });
    if (error) toast.error("Couldn't save it", error.message);
    onChange();
  };

  const board = [...members].sort((a, b) => (byUser[b.id]?.size ?? 0) - (byUser[a.id]?.size ?? 0));

  return (
    <section className="section">
      {todayIndex >= 0 && (
        <p className={styles.day}>
          Day <b>{todayIndex + 1}</b> of {days.length}
        </p>
      )}
      <div className={styles.squares} role="img" aria-label={`You trained ${mine.size} of ${days.length} days`}>
        {days.map((d) => (
          <span key={d} className={`${styles.square} ${mine.has(d) ? styles.done : ""} ${d === today ? styles.today : ""}`} />
        ))}
      </div>
      <p className="hint">{mine.size} of {days.length} days trained</p>
      {todayIndex >= 0 && (
        <button className={`btn btn-wide ${loggedToday ? "btn-outline" : ""}`} onClick={() => void toggle()} aria-pressed={loggedToday}>
          {loggedToday ? <><Check size={18} /> Trained today (tap to undo)</> : "Log today's session"}
        </button>
      )}
      <ul className={styles.board}>
        {board.map((m) => {
          const count = byUser[m.id]?.size ?? 0;
          const inARow = streak(byUser[m.id] ?? new Set(), today);
          return (
            <li key={m.id}>
              <span>{m.display_name}</span>
              <span>{count} {count === 1 ? "day" : "days"}{inARow >= 2 && <b className={styles.flame}> 🔥 {inARow}</b>}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
