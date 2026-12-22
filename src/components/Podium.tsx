import { useState } from "react";
import { formatScore } from "../lib/scoring";
import type { Result, ScoreType } from "../lib/types";
import styles from "./Podium.module.css";

type Props = { eventId: number; ranked: (Result & { place: number })[]; names: Record<string, string>; scoreType: ScoreType };

const seenKey = (id: number) => `prove-it-podium-${id}`;
function alreadySeen(id: number) {
  try {
    return localStorage.getItem(seenKey(id)) === "1";
  } catch {
    return false;
  }
}

// The big reveal, shown once per phone: 3rd, then 2nd, then 1st.
export function Podium({ eventId, ranked, names, scoreType }: Props) {
  const [open, setOpen] = useState(() => ranked.length > 0 && !alreadySeen(eventId));
  if (!open) return null;

  const close = () => {
    try {
      localStorage.setItem(seenKey(eventId), "1");
    } catch {
      // Storage blocked: the reveal shows again next time, which is harmless.
    }
    setOpen(false);
  };

  const step = (place: number) => ranked.reduce<typeof ranked>((list, r) => (r.place === place ? [...list, r] : list), []);
  // Shown left to right as 2nd, 1st, 3rd, revealed in the order 3rd, 2nd, 1st.
  const columns = [2, 1, 3];

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-label="Results">
      <p className={styles.top}>The results are in</p>
      <div className={styles.podium}>
        {columns.map((place) => (
          <div key={place} className={`${styles.col} ${styles[`p${place}`]}`}>
            {step(place).map((r) => (
              <div key={r.id} className={styles.who}>
                <b>{names[r.user_id]}</b>
                <span>{formatScore(r.score, scoreType)}</span>
              </div>
            ))}
            <div className={styles.block}>{step(place).length > 0 && place}</div>
          </div>
        ))}
      </div>
      <button className="btn btn-wide" onClick={close} autoFocus>See the leaderboard</button>
    </div>
  );
}
