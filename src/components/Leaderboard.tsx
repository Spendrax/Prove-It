import { useState } from "react";
import { Play } from "lucide-react";
import { counts, formatScore, rank } from "../lib/scoring";
import { supabase } from "../lib/supabase";
import { toast } from "../lib/toast";
import type { ChallengeEvent, Result } from "../lib/types";
import { ClipVideo } from "./ClipVideo";
import styles from "./Leaderboard.module.css";

type Props = {
  event: ChallengeEvent;
  results: Result[];
  names: Record<string, string>;
  userId: string;
  revealed: boolean;
  attempts: { done: number; total: number };
  onChange: () => void;
};

// Hidden until everyone is in (or time is up), so nobody sees the scores to beat before their own try.
export function Leaderboard({ event, results, names, userId, revealed, attempts, onChange }: Props) {
  const [watching, setWatching] = useState<number | null>(null);
  const toConfirm = results.filter((r) => r.witness_id === userId && !r.confirmed_at);
  const waiting = results.filter((r) => !counts(r));
  const ranked = rank(results, event.score_type);

  const confirm = async (r: Result) => {
    const { error } = await supabase.rpc("confirm_result", { p_result: r.id, p_score: r.score });
    if (error) toast.error("Not confirmed", error.message);
    onChange();
  };

  const proof = (r: Result) => {
    const seen = r.witness_id && r.confirmed_at ? `Seen by ${names[r.witness_id]}` : null;
    return [seen, r.video_path && "Video"].filter(Boolean).join(" + ");
  };

  return (
    <section className="section">
      <h2 className="heading">Leaderboard</h2>

      {toConfirm.map((r) => (
        <div key={r.id} className={`frame ${styles.confirm}`}>
          <p>Did you see <b>{names[r.user_id]}</b> do <b>{formatScore(r.score, event.score_type)}</b>?</p>
          <button className="btn" onClick={() => void confirm(r)}>Yes, I saw it</button>
        </div>
      ))}

      {!revealed && (
        <div className={`frame ${styles.hidden}`}>
          <b>{attempts.done} of {attempts.total} attempts in</b>
          <p>Results unlock when everyone's done, or 15 minutes after the end.</p>
        </div>
      )}
      {revealed && ranked.length === 0 && <p className={styles.empty}>No proven results yet.</p>}
      {revealed && ranked.length > 0 && <ol className={`frame ${styles.lanes}`}>
        {ranked.map((r) => (
          <li key={r.id} className={r.user_id === userId ? styles.me : undefined}>
            <span className={styles.place}>{r.place}</span>
            <span className={styles.who}>
              <b>{names[r.user_id]}</b>
              <small>{proof(r)}</small>
            </span>
            <span className={styles.score}>{formatScore(r.score, event.score_type)}</span>
            {r.video_path && (
              <button
                className={styles.play}
                onClick={() => setWatching(watching === r.id ? null : r.id)}
                aria-expanded={watching === r.id}
                aria-label={`Video of ${names[r.user_id]}`}
              >
                <Play size={18} />
              </button>
            )}
            {watching === r.id && r.video_path && <div className={styles.video}><ClipVideo path={r.video_path} /></div>}
          </li>
        ))}
      </ol>}

      {waiting.map((r) => (
        <p key={r.id} className={styles.empty}>
          {names[r.user_id]}: {formatScore(r.score, event.score_type)}, waiting for {r.witness_id ? names[r.witness_id] : "proof"}
        </p>
      ))}
    </section>
  );
}
