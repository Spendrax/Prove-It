import { supabase } from "../lib/supabase";
import { toast } from "../lib/toast";
import type { Member, Prediction } from "../lib/types";
import type { Phase } from "../lib/time";

type Props = {
  eventId: number;
  members: Member[];
  predictions: Prediction[];
  winners: Set<string> | null; // known once the results are out
  phase: Phase;
  userId: string;
  onChange: () => void;
};

export function Predictions({ eventId, members, predictions, winners, phase, userId, onChange }: Props) {
  const names = Object.fromEntries(members.map((m) => [m.id, m.display_name]));
  const mine = predictions.find((p) => p.user_id === userId);

  const pick = async (pickId: string) => {
    const { error } = await supabase.from("predictions").upsert({ event_id: eventId, pick_id: pickId }, { onConflict: "event_id,user_id" });
    if (error) toast.error("Couldn't save your pick", error.message);
    onChange();
  };

  if (phase === "training")
    return (
      <section className="section">
        <h2 className="heading">Who's going to win?</h2>
        <select className="input" value={mine?.pick_id ?? ""} onChange={(e) => void pick(e.target.value)} aria-label="Your pick">
          <option value="" disabled>Pick someone</option>
          {members.map((m) => <option key={m.id} value={m.id}>{m.id === userId ? `${m.display_name} (me)` : m.display_name}</option>)}
        </select>
        <p className="hint">Picks stay secret until the event starts.</p>
      </section>
    );

  if (!predictions.length) return null;
  return (
    <section className="section">
      <h2 className="heading">The picks</h2>
      <ul className="plain">
        {predictions.map((p) => (
          <li key={p.user_id}>
            {names[p.user_id]} picked <b>{names[p.pick_id]}</b>
            {winners && (winners.has(p.pick_id) ? " ✅" : " ❌")}
          </li>
        ))}
      </ul>
    </section>
  );
}
