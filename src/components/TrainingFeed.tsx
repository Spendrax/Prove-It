import { useState } from "react";
import { Trash2 } from "lucide-react";
import { clipsDeletedAt, removeVideo, uploadVideo } from "../lib/clips";
import { supabase } from "../lib/supabase";
import { formatDate } from "../lib/time";
import { toast } from "../lib/toast";
import type { ChallengeEvent, Clip } from "../lib/types";
import { ClipPicker } from "./ClipPicker";
import { ClipVideo } from "./ClipVideo";
import { SaveAllClips } from "./SaveAllClips";
import styles from "./TrainingFeed.module.css";

type Props = {
  event: ChallengeEvent;
  clips: Clip[];
  names: Record<string, string>;
  userId: string;
  over: boolean;
  onChange: () => void;
};

// Training videos, just for sharing: they never touch the leaderboard.
export function TrainingFeed({ event, clips, names, userId, over, onChange }: Props) {
  const remove = async (clip: Clip) => {
    if (!window.confirm("Delete this clip for everyone?")) return;
    try {
      await removeVideo(clip.path);
      const { error } = await supabase.from("clips").delete().eq("id", clip.id);
      if (error) throw error;
    } catch (err) {
      toast.error("Couldn't delete it", (err as Error).message);
    }
    onChange();
  };

  return (
    <section className="section">
      <h2 className="heading">Training</h2>
      {!over && <PostClip event={event} userId={userId} onPosted={onChange} />}
      {over && clips.length > 0 && (
        <>
          <p className="hint">Training clips are deleted after {formatDate(new Date(clipsDeletedAt(event)).toISOString())}. Save the ones you want.</p>
          <SaveAllClips clips={clips} names={names} />
        </>
      )}
      {clips.length === 0 && <p className="hint">{over ? "No training clips." : "No clips yet. Post the first one."}</p>}
      <ul className={styles.list}>
        {clips.map((clip) => (
          <li key={clip.id}>
            <div className={styles.by}>
              <span><b>{names[clip.user_id]}</b> {formatDate(clip.created_at)}</span>
              {clip.user_id === userId && (
                <button className="btn btn-ghost" onClick={() => void remove(clip)} aria-label="Delete my clip"><Trash2 size={18} /></button>
              )}
            </div>
            <ClipVideo path={clip.path} />
            {clip.caption && <p className={styles.caption}>{clip.caption}</p>}
          </li>
        ))}
      </ul>
    </section>
  );
}

function PostClip({ event, userId, onPosted }: { event: ChallengeEvent; userId: string; onPosted: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState(false);

  const post = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;
    setBusy(true);
    try {
      const path = await uploadVideo(file, event.id, userId, "training");
      const { error } = await supabase.from("clips").insert({ event_id: event.id, path, caption: caption.trim() });
      if (error) {
        await removeVideo(path).catch(() => {});
        throw error;
      }
      setFile(null);
      setCaption("");
      onPosted();
    } catch (err) {
      toast.error("Couldn't post it", (err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={post} className="form">
      <ClipPicker file={file} onChange={setFile} />
      {file && (
        <>
          <label>
            <span className="label">Caption (optional)</span>
            <input className="input" value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={200} />
          </label>
          <button className="btn btn-wide" disabled={busy}>{busy ? "Posting…" : "Post clip"}</button>
        </>
      )}
    </form>
  );
}
