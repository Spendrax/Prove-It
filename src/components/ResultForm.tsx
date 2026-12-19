import { useState } from "react";
import { removeVideo, uploadVideo } from "../lib/clips";
import { isTime } from "../lib/scoring";
import { supabase } from "../lib/supabase";
import { toast } from "../lib/toast";
import type { ChallengeEvent, Member, Result } from "../lib/types";
import { ClipPicker } from "./ClipPicker";

type Props = { event: ChallengeEvent; members: Member[]; mine?: Result; userId: string; onSent: () => void };

// My result on event day: a score, plus a video or someone who saw it (or both).
export function ResultForm({ event, members, mine, userId, onSent }: Props) {
  const [minutes, setMinutes] = useState("");
  const [amount, setAmount] = useState("");
  const [witness, setWitness] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const time = isTime(event.score_type);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file && !witness) return setError("Add a video or pick who saw you.");
    setBusy(true);
    setError(null);
    try {
      const path = file && (await uploadVideo(file, event.id, userId, "final"));
      const { error } = await supabase.rpc("submit_result", {
        p_event: event.id,
        p_score: Number(amount) + Number(minutes) * 60,
        p_video: path,
        p_witness: witness || null,
      });
      if (error) {
        if (path) await removeVideo(path).catch(() => {});
        throw error;
      }
      // The new result is in, so the old video is no longer anyone's proof.
      if (mine?.video_path) await removeVideo(mine.video_path).catch(() => {});
      setMinutes("");
      setAmount("");
      setWitness("");
      setFile(null);
      toast("Result sent");
      onSent();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="section">
      <h2 className="heading">{mine ? "Beat your result" : "Your result"}</h2>
      {mine && <p className="hint">Sending a new one replaces what you have now, even if it's worse.</p>}
      <form onSubmit={send} className="form">
        <div className="row">
          {time && (
            <label>
              <span className="label">Minutes</span>
              <input className="input" type="number" inputMode="numeric" min="0" max="9999" value={minutes} onChange={(e) => setMinutes(e.target.value)} placeholder="0" />
            </label>
          )}
          <label>
            <span className="label">{time ? "Seconds" : event.score_type === "distance" ? "Metres" : "Reps"}</span>
            <input
              className="input"
              type="number"
              inputMode={event.score_type === "reps" ? "numeric" : "decimal"}
              min="0"
              max={time ? "59.99" : "999999"}
              step={event.score_type === "reps" ? "1" : "0.01"}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              required
            />
          </label>
        </div>
        <label>
          <span className="label">Who saw you do it?</span>
          <select className="input" value={witness} onChange={(e) => setWitness(e.target.value)}>
            <option value="">Nobody, I was alone</option>
            {members.reduce<React.ReactNode[]>((options, m) => {
              if (m.id !== userId) options.push(<option key={m.id} value={m.id}>{m.display_name}</option>);
              return options;
            }, [])}
          </select>
        </label>
        <div>
          <span className="label">{witness ? "Video (optional)" : "Video"}</span>
          <ClipPicker file={file} onChange={setFile} />
        </div>
        {error && <p className="error" role="alert">{error}</p>}
        <button className="btn btn-wide" disabled={busy}>{busy ? "Sending…" : "Send my result"}</button>
      </form>
    </section>
  );
}
