import { useState } from "react";
import { ArrowLeft, Pencil, UserPlus } from "lucide-react";
import { useEvent } from "../hooks/useEvent";
import { useNow } from "../hooks/useNow";
import { inviteLink } from "../lib/invite";
import { SCORE_TYPES } from "../lib/scoring";
import { formatDate, phase, timeLeft } from "../lib/time";
import { toast } from "../lib/toast";
import type { ChallengeEvent } from "../lib/types";
import { EventForm } from "./EventForm";
import { Leaderboard } from "./Leaderboard";
import { ResultForm } from "./ResultForm";
import { TrainingFeed } from "./TrainingFeed";
import styles from "./EventPage.module.css";

async function invite(event: ChallengeEvent) {
  const url = inviteLink(event.invite_code);
  if (navigator.share) {
    // Closing the share sheet rejects too, so there is nothing to report.
    await navigator.share({ title: event.name, text: `Join "${event.name}" on Prove It. Code: ${event.invite_code}`, url }).catch(() => {});
    return;
  }
  try {
    await navigator.clipboard.writeText(url);
    toast("Invite link copied");
  } catch {
    toast("Send your friends this code", event.invite_code);
  }
}

export function EventPage({ id, userId, onBack }: { id: number; userId: string; onBack: () => void }) {
  const { data, error, reload } = useEvent(id);
  const now = useNow();
  const [editing, setEditing] = useState(false);

  const back = (
    <button className="btn btn-ghost" onClick={onBack}>
      <ArrowLeft size={20} /> Events
    </button>
  );
  if (!data) return <main className="page">{back}{error ? <p className="error">{error}</p> : <p>Loading…</p>}</main>;

  const { event, members, clips, results } = data;
  const current = phase(event, now);
  const names = Object.fromEntries(members.map((m) => [m.id, m.display_name]));

  if (editing)
    return (
      <EventForm
        event={event}
        onCancel={() => setEditing(false)}
        onSaved={() => {
          setEditing(false);
          void reload();
        }}
      />
    );

  return (
    <main className="page">
      <div className={styles.bar}>
        {back}
        {event.created_by === userId && current === "training" && (
          <button className="btn btn-ghost" onClick={() => setEditing(true)}><Pencil size={18} /> Edit</button>
        )}
      </div>

      <h1 className="title">{event.name}</h1>
      <p className={styles.count}>
        {current === "training" && <><b>{timeLeft(event.starts_at, now)}</b> left to train</>}
        {current === "live" && <><b>{timeLeft(event.ends_at, now)}</b> left to prove it</>}
        {current === "over" && <b>Finished</b>}
      </p>
      <p className={styles.details}>
        {SCORE_TYPES[event.score_type].label}. {formatDate(event.starts_at)} to {formatDate(event.ends_at)}.
      </p>
      {event.rules && <p className={styles.rules}>{event.rules}</p>}
      {error && <p className="error">{error}</p>}

      <p className={styles.people}>{members.map((m) => m.display_name).join(", ")}</p>
      {current !== "over" && (
        <button className="btn btn-outline" onClick={() => void invite(event)}><UserPlus size={18} /> Invite friends</button>
      )}

      {current !== "training" && <Leaderboard event={event} results={results} names={names} userId={userId} onChange={reload} />}
      {current === "live" && (
        <ResultForm event={event} members={members} mine={results.find((r) => r.user_id === userId)} userId={userId} onSent={reload} />
      )}
      <TrainingFeed event={event} clips={clips} names={names} userId={userId} over={current === "over"} onChange={reload} />
    </main>
  );
}
