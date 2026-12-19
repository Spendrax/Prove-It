import { useEffect, useRef } from "react";
import { SwitchCamera } from "lucide-react";
import { useRecorder } from "../hooks/useRecorder";
import styles from "./Clip.module.css";

export function CameraView({ onDone, onCancel }: { onDone: (file: File) => void; onCancel: () => void }) {
  const { stream, secondsLeft, error, start, stop, flip } = useRecorder(onDone);
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (video.current) video.current.srcObject = stream;
  }, [stream]);

  const recording = secondsLeft !== null;
  return (
    <div>
      {error ? <p className="error" role="alert">{error}</p> : <video ref={video} className={styles.video} autoPlay muted playsInline />}
      {recording && <p className={styles.left}>Recording, {secondsLeft} s left</p>}
      <div className={styles.controls}>
        {recording ? (
          <button type="button" className="btn" onClick={stop}>Stop</button>
        ) : (
          <>
            <button type="button" className="btn" onClick={start} disabled={!stream}>Record</button>
            <button type="button" className="btn btn-outline" onClick={flip} disabled={!stream}><SwitchCamera size={18} /> Flip</button>
            <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>
          </>
        )}
      </div>
    </div>
  );
}
