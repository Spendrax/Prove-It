import { useEffect, useState } from "react";
import { LogOut, Plus } from "lucide-react";
import { useEvents } from "../hooks/useEvents";
import { useNow } from "../hooks/useNow";
import { takeInvite } from "../lib/invite";
import { SCORE_TYPES } from "../lib/scoring";
import { supabase } from "../lib/supabase";
import { phase, timeLeft } from "../lib/time";
import { toast } from "../lib/toast";
import type { ChallengeEvent } from "../lib/types";
import { EventForm } from "./EventForm";
import { Season } from "./Season";
import styles from "./Home.module.css";

export function Home({ onOpen }: { onOpen: (id: number) => void }) {
  const { events, error } = useEvents();
  const now = useNow();
  const [creating, setCreating] = useState(false);
  const [code, setCode] = useState("");

  const join = async (inviteCode: string) => {
    const { data, error } = await supabase.rpc("join_event", { p_code: inviteCode });
    if (error) toast.error("Couldn't join", error.message);
    else onOpen(data as number);
  };

  // Opened from an invite link: join right away.
  useEffect(() => {
    const invite = takeInvite();
    if (invite) void join(invite);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (creating) return <EventForm onCancel={() => setCreating(false)} onSaved={onOpen} />;

  return (
    <main className="page">
      <header className={styles.header}>
        <h1 className="title">Prove It</h1>
        <button className="btn btn-ghost" onClick={() => void supabase.auth.signOut()} aria-label="Log out">
          <LogOut size={20} />
        </button>
      </header>

      <button className="btn btn-wide" onClick={() => setCreating(true)}>
        <Plus size={20} /> Create an event
      </button>

      {error && <p className="error">{error}</p>}
      {events?.length === 0 && <p className={styles.empty}>No events yet. Create one, or join a friend's with their code.</p>}
      <ul className={styles.list}>
        {events?.map((event) => (
          <li key={event.id}>
            <button className={`frame ${styles.event}`} onClick={() => onOpen(event.id)}>
              <strong>{event.name}</strong>
              <span>{SCORE_TYPES[event.score_type].label}</span>
              <Status event={event} now={now} />
            </button>
          </li>
        ))}
      </ul>

      {events && <Season events={events} />}

      <form
        className={styles.join}
        onSubmit={(e) => {
          e.preventDefault();
          void join(code);
        }}
      >
        <label className="label" htmlFor="code">Have a code?</label>
        <input
          id="code"
          className="input"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8))}
          autoCapitalize="characters"
          autoComplete="off"
        />
        <button className="btn btn-outline" disabled={code.length !== 8}>Join</button>
      </form>
    </main>
  );
}

function Status({ event, now }: { event: ChallengeEvent; now: number }) {
  const current = phase(event, now);
  if (current === "live") return <em className={styles.live}>On now, {timeLeft(event.ends_at, now)} left</em>;
  return <em>{current === "training" ? `Starts in ${timeLeft(event.starts_at, now)}` : "Finished"}</em>;
}
