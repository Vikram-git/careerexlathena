"use client";

import { useRef } from "react";
import { APPLY_STEPS } from "@/lib/schemas/application";
import styles from "./apply.module.css";

type StepperProps = {
  step: number;
  onJump?: (step: number) => void;
};

export function Stepper({ step, onJump }: StepperProps) {
  const pct = Math.round((step / APPLY_STEPS.length) * 100);
  const current = APPLY_STEPS[step - 1];
  const listRef = useRef<HTMLDivElement>(null);

  function focusStepButton(index: number) {
    const buttons = listRef.current?.querySelectorAll<HTMLButtonElement>(
      "button[data-exlc-step]",
    );
    buttons?.[index]?.focus();
  }

  return (
    <div className={styles.stepper}>
      <div className={styles.stepperTop}>
        <p className={styles.stepLabel} id="exlc-stepper-label">
          Step {step} of {APPLY_STEPS.length}: {current?.label}
        </p>
        <p className={styles.pct} aria-hidden="true">
          {pct}% complete
        </p>
      </div>
      <div
        className={styles.track}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-labelledby="exlc-stepper-label"
      >
        <div className={styles.fill} style={{ width: `${pct}%` }} />
      </div>
      <div
        className={styles.stepsRow}
        role="tablist"
        aria-label="Application steps"
        ref={listRef}
        onKeyDown={(e) => {
          const idx = APPLY_STEPS.findIndex((s) => s.id === step);
          if (e.key === "ArrowRight" || e.key === "ArrowDown") {
            e.preventDefault();
            focusStepButton(Math.min(APPLY_STEPS.length - 1, idx + 1));
          } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
            e.preventDefault();
            focusStepButton(Math.max(0, idx - 1));
          } else if (e.key === "Home") {
            e.preventDefault();
            focusStepButton(0);
          } else if (e.key === "End") {
            e.preventDefault();
            focusStepButton(APPLY_STEPS.length - 1);
          }
        }}
      >
        {APPLY_STEPS.map((s) => {
          const done = s.id < step;
          const active = s.id === step;
          const canJump = Boolean(onJump) && s.id <= step;
          return (
            <button
              key={s.id}
              type="button"
              role="tab"
              data-exlc-step={s.id}
              aria-selected={active}
              aria-current={active ? "step" : undefined}
              tabIndex={active ? 0 : -1}
              className={[
                styles.stepPill,
                active ? styles.stepPillActive : "",
                done ? styles.stepPillDone : "",
              ]
                .filter(Boolean)
                .join(" ")}
              onClick={() => {
                if (canJump && onJump) onJump(s.id);
              }}
              disabled={!canJump}
            >
              {s.id}. {s.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
