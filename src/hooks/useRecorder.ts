import { useCallback, useEffect, useRef, useState } from "react";
import { MAX_SECONDS } from "../lib/clips";

// MP4 first: it plays on every phone. WebM is the fallback for older Android browsers.
const TYPES = ["video/mp4", "video/webm"];
export const canRecord = () => "MediaRecorder" in window && !!navigator.mediaDevices?.getUserMedia;

// Films with the phone's camera at 720p, which keeps 30 seconds under about 10 MB.
export function useRecorder(onDone: (file: File) => void) {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [facing, setFacing] = useState<"user" | "environment">("environment");
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);

  useEffect(() => {
    let opened: MediaStream | null = null;
    let closed = false;
    navigator.mediaDevices
      .getUserMedia({ audio: true, video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } } })
      .then((s) => {
        opened = s;
        if (closed) s.getTracks().forEach((t) => t.stop());
        else setStream(s);
      })
      .catch(() => setError("Can't use the camera. Allow it in your browser settings, or pick a video from your phone."));
    return () => {
      closed = true;
      if (recorder.current) recorder.current.onstop = null; // leaving mid-recording throws it away
      setStream(null);
      opened?.getTracks().forEach((t) => t.stop());
    };
  }, [facing]);

  const start = () => {
    if (!stream) return;
    const mimeType = TYPES.find((t) => MediaRecorder.isTypeSupported(t));
    const rec = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 2_500_000 });
    const parts: Blob[] = [];
    rec.ondataavailable = (e) => parts.push(e.data);
    rec.onstop = () => {
      setSecondsLeft(null);
      const type = rec.mimeType.split(";")[0] || "video/mp4";
      onDone(new File(parts, "clip", { type }));
    };
    rec.start();
    recorder.current = rec;
    setSecondsLeft(MAX_SECONDS);
  };

  const stop = useCallback(() => {
    if (recorder.current?.state === "recording") recorder.current.stop();
  }, []);

  useEffect(() => {
    if (secondsLeft === null) return;
    if (secondsLeft === 0) return stop();
    const timer = setTimeout(() => setSecondsLeft(secondsLeft - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft, stop]);

  const flip = () => setFacing((f) => (f === "user" ? "environment" : "user"));
  return { stream, secondsLeft, error, start, stop, flip };
}
