import { useState } from "react";
import { supabase } from "../lib/supabase";
import { toast } from "../lib/toast";
import styles from "./Login.module.css";
import { PasswordInput } from "./PasswordInput";

// Shown after opening the password-reset link from the email.
export function NewPassword({ onDone }: { onDone: () => void }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password !== confirm) return setError("The two passwords don't match.");
    const { error } = await supabase.auth.updateUser({ password });
    if (error) return setError(error.message);
    toast("Password saved");
    onDone();
  };

  return (
    <main className={styles.page}>
      <p className={styles.brand}>Prove It</p>
      <h1 className="title">New password</h1>
      <form onSubmit={save} className={styles.form}>
        <PasswordInput label="Password" value={password} onChange={setPassword} autoComplete="new-password" />
        <PasswordInput label="Confirm password" value={confirm} onChange={setConfirm} autoComplete="new-password" />
        <button className="btn btn-wide">Save password</button>
      </form>
      {error && <p className="error">{error}</p>}
    </main>
  );
}
