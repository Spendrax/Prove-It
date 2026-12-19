import { useState } from "react";
import { Download } from "lucide-react";
import { downloadVideo } from "../lib/clips";
import { toast } from "../lib/toast";
import type { Clip } from "../lib/types";

// Two taps on purpose: phones only open the share sheet right after a tap,
// and fetching the videos takes longer than that.
export function SaveAllClips({ clips, names }: { clips: Clip[]; names: Record<string, string> }) {
  const [files, setFiles] = useState<File[] | null>(null);
  const [done, setDone] = useState<number | null>(null);

  const fetchAll = async () => {
    try {
      const fetched: File[] = [];
      for (const clip of clips) {
        setDone(fetched.length);
        const name = `${names[clip.user_id]} ${clip.created_at.slice(0, 10)} ${clip.id}`.replace(/[^\p{L}\p{N} -]/gu, "");
        fetched.push(await downloadVideo(clip.path, name));
      }
      setFiles(fetched);
    } catch (err) {
      toast.error("Couldn't get the clips", (err as Error).message);
    }
    setDone(null);
  };

  const save = async () => {
    if (!files) return;
    if (navigator.canShare?.({ files })) {
      try {
        return await navigator.share({ files });
      } catch (err) {
        if ((err as Error).name === "AbortError") return; // closed the share sheet
      }
    }
    for (const file of files) {
      const link = document.createElement("a");
      link.href = URL.createObjectURL(file);
      link.download = file.name;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
    }
  };

  if (files) return <button className="btn btn-wide" onClick={() => void save()}><Download size={18} /> Save {files.length} to my phone</button>;
  return (
    <button className="btn btn-outline btn-wide" onClick={() => void fetchAll()} disabled={done !== null}>
      <Download size={18} /> {done === null ? "Download all clips" : `Getting clip ${done + 1} of ${clips.length}…`}
    </button>
  );
}
