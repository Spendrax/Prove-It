import { useState } from "react";
import { ArrowLeft, Pencil, UserPlus } from "lucide-react";
import { useEvent } from "../hooks/useEvent";
import { useNow } from "../hooks/useNow";
import { awards } from "../lib/awards";
import { inviteLink } from "../lib/invite";
import { rank, SCORE_TYPES } from "../lib/scoring";
import { supabase } from "../lib/supabase";
import { formatDate, phase, timeLeft } from "../lib/time";
import { toast } from "../lib/toast";
import type { ChallengeEvent, Idea } from "../lib/types";
import { Awards } from "./Awards";
import { Comments } from "./Comments";
import { EventForm } from "./EventForm";
import { Leaderboard } from "./Leaderboard";
import { NextChallenge } from "./NextChallenge";
import { Podium } from "./Podium";
import { Predictions } from "./Predictions";
import { ResultForm } from "./ResultForm";
import { TrainingFeed } from "./TrainingFeed";
import { TrainingTracker } from "./TrainingTracker";
import styles from "./EventPage.module.css";

const GRACE = 15 * 60 * 1000; // results unlock 15 minutes after the end at the latest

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

type Props = { id: number; userId: string; onBack: () => void; onOpen: (id: number) => void };

export function EventPage({ id, userId, onBack, onOpen }: Props) {
  const { data, error, reload } = useEvent(id);
  const now = useNow();
  const [editing, setEditing] = useState(false);
  const [settingUp, setSettingUp] = useState<Idea | null>(null);

  const back = (
    <button className="btn btn-ghost" onClick={onBack}>
      <ArrowLeft size={20} /> Events
    </button>
  );
  if (!data) return <main className="page">{back}{error ? <p className="error">{error}</p> : <p>Loading…</p>}</main>;

  const { event, members, clips, results, reactions, comments, logs, predictions, ideas, attempts } = data;
  const current = phase(event, now);
  const names = Object.fromEntries(members.map((m) => [m.id, m.display_name]));
  const revealed = current !== "training" && (attempts.done >= attempts.total || now > Date.parse(event.ends_at) + GRACE);
  const ranked = revealed ? rank(results, event.score_type) : [];
  const winners = revealed ? new Set(ranked.reduce<string[]>((ids, r) => (r.place === 1 ? [...ids, r.user_id] : ids), [])) : null;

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

  if (settingUp)
    return (
      <EventForm
        preset={settingUp}
        onCancel={() => setSettingUp(null)}
        onSaved={async (newId) => {
          const { error } = await supabase.rpc("copy_members", { p_from: event.id, p_to: newId });
          if (error) toast.error("Event made, but couldn't add everyone", "Share the invite link instead.");
          onOpen(newId);
        }}
      />
    );

  return (
    <main className="page">
      {revealed && <Podium eventId={event.id} ranked={ranked} names={names} scoreType={event.score_type} />}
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

      {current === "training" && <TrainingTracker event={event} members={members} logs={logs} userId={userId} now={now} onChange={reload} />}
      {current !== "training" && (
        <Leaderboard event={event} results={results} names={names} userId={userId} revealed={revealed} attempts={attempts} onChange={reload} />
      )}
      {current === "live" && (
        <ResultForm event={event} members={members} mine={results.find((r) => r.user_id === userId)} userId={userId} onSent={reload} />
      )}
      {current === "over" && revealed && (
        <Awards list={awards({ ranked, logs, clips, reactions, predictions })} names={names} />
      )}
      <Predictions eventId={event.id} members={members} predictions={predictions} winners={current === "over" ? winners : null} phase={current} userId={userId} onChange={reload} />
      {current === "over" && (
        <NextChallenge eventId={event.id} ideas={ideas} names={names} userId={userId} onChange={reload} onSetUp={setSettingUp} />
      )}

      <section className="section">
        <h2 className="heading">Trash talk</h2>
        <Comments eventId={event.id} clipId={null} comments={comments} names={names} userId={userId} onChange={reload} />
      </section>

      <TrainingFeed event={event} clips={clips} reactions={reactions} comments={comments} names={names} userId={userId} over={current === "over"} onChange={reload} />
    </main>
  );
}
