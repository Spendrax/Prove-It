import { useState } from "react";
import { Send, Trash2 } from "lucide-react";
import { supabase } from "../lib/supabase";
import { toast } from "../lib/toast";
import type { Comment } from "../lib/types";
import styles from "./Comments.module.css";

type Props = {
  eventId: number;
  clipId: number | null; // null: the event's own trash talk
  comments: Comment[];
  names: Record<string, string>;
  userId: string;
  onChange: () => void;
};

export function Comments({ eventId, clipId, comments, names, userId, onChange }: Props) {
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const here = comments.reduce<Comment[]>((list, c) => (c.clip_id === clipId ? [...list, c] : list), []);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.from("comments").insert({ event_id: eventId, clip_id: clipId, body: body.trim() });
    setBusy(false);
    if (error) return toast.error("Couldn't send it", error.message);
    setBody("");
    onChange();
  };

  const remove = async (id: number) => {
    const { error } = await supabase.from("comments").delete().eq("id", id);
    if (error) toast.error("Couldn't delete it", error.message);
    onChange();
  };

  return (
    <div className={styles.box}>
      {here.length > 0 && (
        <ul className={styles.list}>
          {here.map((c) => (
            <li key={c.id}>
              <span><b>{names[c.user_id]}</b> {c.body}</span>
              {c.user_id === userId && (
                <button className={styles.del} onClick={() => void remove(c.id)} aria-label="Delete my comment"><Trash2 size={16} /></button>
              )}
            </li>
          ))}
        </ul>
      )}
      <form className={styles.form} onSubmit={send}>
        <input
          className="input"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={clipId === null ? "Talk some trash…" : "Say something…"}
          aria-label={clipId === null ? "Trash talk" : "Comment on this clip"}
          maxLength={280}
          required
          pattern=".*\S.*"
        />
        <button className="btn" disabled={busy} aria-label="Send"><Send size={18} /></button>
      </form>
    </div>
  );
}
