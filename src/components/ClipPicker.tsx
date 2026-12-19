import { useEffect, useState } from "react";
import { Film, SwitchCamera, Video } from "lucide-react";
import { canRecord } from "../hooks/useRecorder";
import { checkVideo, MAX_SECONDS } from "../lib/clips";
import { CameraView } from "./CameraView";
import styles from "./Clip.module.css";

// Film a clip or pick one from the phone, then look at it before sending.
export function ClipPicker({ file, onChange }: { file: File | null; onChange: (file: File | null) => void }) {
  const [filming, setFilming] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pick = async (picked: File | undefined) => {
    if (!picked) return;
    const problem = await checkVideo(picked);
    setError(problem);
    if (!problem) onChange(picked);
  };

  if (filming)
    return (
      <CameraView
        onCancel={() => setFilming(false)}
        onDone={(clip) => {
          setFilming(false);
          onChange(clip);
        }}
      />
    );
  if (file) return <Preview file={file} onRemove={() => onChange(null)} />;

  return (
    <div>
      <div className={styles.controls}>
        {canRecord() && (
          <button type="button" className="btn btn-outline" onClick={() => setFilming(true)}><Video size={18} /> Film it</button>
        )}
        <label className={`btn btn-outline ${styles.file}`}>
          <Film size={18} /> Pick a video
          <input
            type="file"
            accept="video/*"
            onChange={(e) => {
              void pick(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
      </div>
      <p className="hint">{MAX_SECONDS} seconds at most.</p>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}

function Preview({ file, onRemove }: { file: File; onRemove: () => void }) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);
  return (
    <div>
      <video className={styles.video} src={url} controls playsInline />
      <div className={styles.controls}>
        <button type="button" className="btn btn-ghost" onClick={onRemove}><SwitchCamera size={18} /> Use another video</button>
      </div>
    </div>
  );
}
