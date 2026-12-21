import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import styles from "./PasswordInput.module.css";

type Props = { label: string; value: string; onChange: (value: string) => void; autoComplete: string };

// Password box with an eye button that shows or hides what was typed.
export function PasswordInput({ label, value, onChange, autoComplete }: Props) {
  const [shown, setShown] = useState(false);
  return (
    <label>
      <span className="label">{label}</span>
      <span className={styles.wrap}>
        <input
          className="input"
          type={shown ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          required
          minLength={8}
          autoComplete={autoComplete}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
        />
        <button type="button" className={styles.eye} onClick={() => setShown(!shown)} aria-label={shown ? "Hide password" : "Show password"} aria-pressed={shown}>
          {shown ? <EyeOff size={20} /> : <Eye size={20} />}
        </button>
      </span>
    </label>
  );
}
