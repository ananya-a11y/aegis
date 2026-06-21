"use client";

import { useEffect, useState } from "react";

const STAGES = [
  "Screening your message",
  "Consulting the model",
  "Screening the reply",
];

export function ThinkingIndicator() {
  const [active, setActive] = useState(0);

  useEffect(() => {
    const t = setInterval(
      () => setActive((p) => Math.min(p + 1, STAGES.length - 1)),
      1700,
    );
    return () => clearInterval(t);
  }, []);

  return (
    <div className="thinking" role="status" aria-label="Working">
      {STAGES.map((label, i) => {
        const state = i < active ? "done" : i === active ? "active" : "pending";
        return (
          <div key={label} className={`thinking__row thinking--${state}`}>
            <span className="thinking__dot" aria-hidden />
            <span className="thinking__label">{label}</span>
          </div>
        );
      })}
    </div>
  );
}
