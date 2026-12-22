import { supabase } from "../lib/supabase";
import { toast } from "../lib/toast";
import type { Emoji, Reaction } from "../lib/types";
import styles from "./Reactions.module.css";

const EMOJI: Record<Emoji, string> = { fire: "🔥", laugh: "😂", strong: "💪" };

type Props = { eventId: number; clipId: number; reactions: Reaction[]; userId: string; onChange: () => void };

export function Reactions({ eventId, clipId, reactions, userId, onChange }: Props) {
  const toggle = async (emoji: Emoji, mine: boolean) => {
    const table = supabase.from("reactions");
    const { error } = mine
      ? await table.delete().eq("clip_id", clipId).eq("user_id", userId).eq("emoji", emoji)
      : await table.insert({ clip_id: clipId, event_id: eventId, emoji });
    if (error) toast.error("Couldn't react", error.message);
    onChange();
  };

  return (
    <div className={styles.row}>
      {(Object.keys(EMOJI) as Emoji[]).map((emoji) => {
        const { count, mine } = reactions.reduce(
          (sum, r) => (r.clip_id === clipId && r.emoji === emoji ? { count: sum.count + 1, mine: sum.mine || r.user_id === userId } : sum),
          { count: 0, mine: false },
        );
        return (
          <button key={emoji} className={`${styles.chip} ${mine ? styles.mine : ""}`} onClick={() => void toggle(emoji, mine)} aria-pressed={mine}>
            {EMOJI[emoji]} {count > 0 && count}
          </button>
        );
      })}
    </div>
  );
}
