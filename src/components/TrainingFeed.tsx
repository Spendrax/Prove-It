import { useState } from "react";
import { Trash2 } from "lucide-react";
import { clipsDeletedAt, removeVideo, uploadVideo } from "../lib/clips";
import { supabase } from "../lib/supabase";
import { formatDate } from "../lib/time";
import { toast } from "../lib/toast";
import { dayKey } from "../lib/days";
import type { ChallengeEvent, Clip, Comment, Reaction } from "../lib/types";
import { ClipPicker } from "./ClipPicker";
import { ClipVideo } from "./ClipVideo";
import { Comments } from "./Comments";
import { Reactions } from "./Reactions";
import { SaveAllClips } from "./SaveAllClips";
import styles from "./TrainingFeed.module.css";

type Props = {
  event: ChallengeEvent;
  clips: Clip[];
  reactions: Reaction[];
  comments: Comment[];
  names: Record<string, string>;
  userId: string;
  over: boolean;
  onChange: () => void;
};

// Training videos, just for sharing: they never touch the leaderboard.
export function TrainingFeed({ event, clips, reactions, comments, names, userId, over, onChange }: Props) {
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
            <Reactions eventId={event.id} clipId={clip.id} reactions={reactions} userId={userId} onChange={onChange} />
            <Comments eventId={event.id} clipId={clip.id} comments={comments} names={names} userId={userId} onChange={onChange} />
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
      // Posting a clip counts as training today. Outside the training days this is refused, which is fine.
      await supabase.from("training_logs").insert({ event_id: event.id, day: dayKey(new Date()) });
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
