import { useEffect, useRef, useState } from "react";
import { SwitchCamera } from "lucide-react";
import { useRecorder } from "../hooks/useRecorder";
import styles from "./Clip.module.css";

export function CameraView({ onDone, onCancel }: { onDone: (file: File) => void; onCancel: () => void }) {
  const { stream, secondsLeft, error, start, stop, flip } = useRecorder(onDone);
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (video.current) video.current.srcObject = stream;
  }, [stream]);

  // 3, 2, 1, then it starts recording by itself.
  const [count, setCount] = useState<number | null>(null);
  const startNow = useRef(start);
  startNow.current = start;
  useEffect(() => {
    if (count === null) return;
    if (count === 0) {
      setCount(null);
      return startNow.current();
    }
    const timer = setTimeout(() => setCount(count - 1), 1000);
    return () => clearTimeout(timer);
  }, [count]);

  const recording = secondsLeft !== null;
  return (
    <div>
      {error ? (
        <p className="error" role="alert">{error}</p>
      ) : (
        <div className={styles.stage}>
          <video ref={video} className={styles.video} autoPlay muted playsInline />
          {count !== null && <span className={styles.count} aria-live="assertive">{count}</span>}
        </div>
      )}
      {recording && <p className={styles.left}>Recording, {secondsLeft} s left</p>}
      <div className={styles.controls}>
        {count !== null ? (
          <button type="button" className="btn btn-outline" onClick={() => setCount(null)}>Cancel countdown</button>
        ) : recording ? (
          <button type="button" className="btn" onClick={stop}>Stop</button>
        ) : (
          <>
            <button type="button" className="btn" onClick={() => setCount(3)} disabled={!stream}>Record</button>
            <button type="button" className="btn btn-outline" onClick={flip} disabled={!stream}><SwitchCamera size={18} /> Flip</button>
            <button type="button" className="btn btn-ghost" onClick={onCancel}>Cancel</button>
          </>
        )}
      </div>
    </div>
  );
}
