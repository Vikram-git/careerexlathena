"use client";

import { useMemo, useState } from "react";
import styles from "./apply.module.css";

type ChipInputProps = {
  label: string;
  values: string[];
  suggestions?: string[];
  placeholder?: string;
  onChange: (next: string[]) => void;
};

export function ChipInput({
  label,
  values,
  suggestions = [],
  placeholder,
  onChange,
}: ChipInputProps) {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);

  const filtered = useMemo(() => {
    const q = text.trim().toLowerCase();
    if (!q) return suggestions.filter((s) => !values.includes(s)).slice(0, 8);
    return suggestions
      .filter((s) => s.toLowerCase().includes(q) && !values.includes(s))
      .slice(0, 8);
  }, [suggestions, text, values]);

  function add(value: string) {
    const v = value.trim();
    if (!v || values.includes(v)) return;
    onChange([...values, v]);
    setText("");
    setOpen(false);
  }

  return (
    <div className={styles.field}>
      <span className={styles.label}>{label}</span>
      <input
        className={styles.input}
        value={text}
        placeholder={placeholder}
        onChange={(e) => {
          setText(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === ",") {
            e.preventDefault();
            add(text.replace(/,/g, ""));
          }
          if (e.key === "Backspace" && !text && values.length) {
            onChange(values.slice(0, -1));
          }
        }}
        aria-autocomplete="list"
      />
      {open && filtered.length > 0 ? (
        <ul className={styles.suggest} role="listbox">
          {filtered.map((s) => (
            <li key={s}>
              <button type="button" onMouseDown={() => add(s)}>
                {s}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <div className={styles.chips}>
        {values.map((v) => (
          <span key={v} className={styles.chip}>
            {v}
            <button
              type="button"
              className={styles.chipRemove}
              aria-label={`Remove ${v}`}
              onClick={() => onChange(values.filter((x) => x !== v))}
            >
              ×
            </button>
          </span>
        ))}
      </div>
    </div>
  );
}
