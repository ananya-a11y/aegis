"use client";

import { useEffect, useRef, type KeyboardEvent } from "react";

const MAX = 4000;

export function Composer({
  value,
  onChange,
  onSend,
  sending,
}: {
  value: string;
  onChange: (v: string) => void;
  onSend: () => void;
  sending: boolean;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);

  // auto-grow the textarea up to a max height
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "0px";
    el.style.height = `${Math.min(el.scrollHeight, 168)}px`;
  }, [value]);

  const canSend = value.trim().length > 0 && !sending;

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (canSend) onSend();
    }
  }

  return (
    <div className="dock">
      <div className="composer">
        <textarea
          ref={ref}
          className="composer__ta"
          rows={1}
          placeholder="Ask anything — it's screened both ways…"
          value={value}
          maxLength={MAX}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
        />
        <button
          className="send"
          onClick={onSend}
          disabled={!canSend}
          aria-label="Send message"
        >
          <svg viewBox="0 0 24 24" fill="none" aria-hidden>
            <path
              d="M5 12h13M12 5l7 7-7 7"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>
      <div className="dock__meta">
        <span>↵ send · ⇧↵ newline</span>
        <span className={MAX - value.length < 200 ? "count count--warn" : "count"}>
          {value.length} / {MAX}
        </span>
      </div>
    </div>
  );
}
