import type { Award } from "../lib/awards";
import styles from "./Awards.module.css";

export function Awards({ list, names }: { list: Award[]; names: Record<string, string> }) {
  if (!list.length) return null;
  return (
    <section className="section">
      <h2 className="heading">Awards</h2>
      <ul className={styles.list}>
        {list.map((a) => (
          <li key={a.title} className="frame">
            <small>{a.title}</small>
            <b>{a.userIds.map((id) => names[id]).join(" & ")}</b>
            <span>{a.detail}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
