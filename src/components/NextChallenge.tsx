import { useState } from "react";
import { Trash2 } from "lucide-react";
import { SCORE_TYPES } from "../lib/scoring";
import { supabase } from "../lib/supabase";
import { toast } from "../lib/toast";
import type { Idea, ScoreType } from "../lib/types";
import styles from "./NextChallenge.module.css";

type Props = {
  eventId: number;
  ideas: Idea[];
  names: Record<string, string>;
  userId: string;
  onChange: () => void;
  onSetUp: (idea: Idea) => void;
};

// Everyone adds ideas, one spin picks next month's challenge for the whole group.
export function NextChallenge({ eventId, ideas, names, userId, onChange, onSetUp }: Props) {
  const [name, setName] = useState("");
  const [scoreType, setScoreType] = useState<ScoreType>("reps");
  const [lit, setLit] = useState<number | null>(null); // the idea highlighted while the wheel turns
  const picked = ideas.find((i) => i.picked);
  const spinning = lit !== null && !picked;

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const { error } = await supabase.from("challenge_ideas").insert({ event_id: eventId, name: name.trim(), score_type: scoreType });
    if (error) return toast.error("Couldn't add it", error.message);
    setName("");
    onChange();
  };

  const remove = async (id: number) => {
    const { error } = await supabase.from("challenge_ideas").delete().eq("id", id);
    if (error) toast.error("Couldn't remove it", error.message);
    onChange();
  };

  const spin = async () => {
    const { data, error } = await supabase.rpc("spin_ideas", { p_event: eventId });
    if (error) return toast.error("Couldn't spin", error.message);
    const winner = ideas.findIndex((i) => i.id === data);
    // Run the highlight around the list a few times, slowing down, and stop on the winner.
    const steps = ideas.length * 3 + winner;
    for (let i = 0; i <= steps; i++) {
      setLit(ideas[i % ideas.length].id);
      await new Promise((r) => setTimeout(r, 60 + (i / steps) ** 3 * 340));
    }
    onChange();
  };

  return (
    <section className="section">
      <h2 className="heading">Next month's challenge</h2>
      {picked && !spinning && (
        <div className={`frame ${styles.picked}`}>
          <small>The wheel picked</small>
          <b>{picked.name}</b>
          <span>{SCORE_TYPES[picked.score_type].label}</span>
          <button className="btn btn-wide" onClick={() => onSetUp(picked)}>Set it up for everyone</button>
        </div>
      )}
      <ul className={styles.list}>
        {ideas.map((idea) => (
          <li key={idea.id} className={(spinning ? lit : picked?.id) === idea.id ? styles.lit : undefined}>
            <span><b>{idea.name}</b> <small>{names[idea.user_id]}</small></span>
            {idea.user_id === userId && !picked && !spinning && (
              <button className={styles.del} onClick={() => void remove(idea.id)} aria-label={`Remove ${idea.name}`}><Trash2 size={16} /></button>
            )}
          </li>
        ))}
      </ul>
      {!picked && (
        <>
          <button className="btn btn-wide" onClick={() => void spin()} disabled={ideas.length < 2 || spinning}>
            {spinning ? "Spinning…" : ideas.length < 2 ? "Add 2 ideas to spin" : "Spin the wheel"}
          </button>
          <form className={styles.add} onSubmit={add}>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Wall sit" aria-label="Challenge idea" maxLength={60} required pattern=".*\S.*" />
            <select className="input" value={scoreType} onChange={(e) => setScoreType(e.target.value as ScoreType)} aria-label="Who wins">
              {Object.entries(SCORE_TYPES).map(([type, { label }]) => <option key={type} value={type}>{label}</option>)}
            </select>
            <button className="btn btn-outline">Add idea</button>
          </form>
        </>
      )}
    </section>
  );
}
