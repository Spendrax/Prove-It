import { useEffect, useState } from "react";
import { videoUrl } from "../lib/clips";
import styles from "./Clip.module.css";

// Plays a stored clip. The link is private and expires after an hour.
export function ClipVideo({ path }: { path: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    videoUrl(path).then(setUrl, () => setFailed(true));
  }, [path]);

  if (failed) return <p>This video couldn't be loaded.</p>;
  // #t=0.1 makes iPhones show a first frame instead of a blank box.
  return <video className={styles.video} src={url ? `${url}#t=0.1` : undefined} controls playsInline preload="metadata" />;
}
