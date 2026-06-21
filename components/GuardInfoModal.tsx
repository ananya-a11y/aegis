"use client";

import { useEffect } from "react";

export function GuardInfoModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="modal-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="How this chat is guarded"
    >
      <div className="modal" onClick={(e) => e.stopPropagation()}>
        <span className="modal__badge">🛡 guarded</span>
        <h2 className="modal__title">Every message is checked — both ways.</h2>
        <p className="modal__body">
          This isn&rsquo;t a normal chatbot. Before any reply reaches you, your
          message <strong>and</strong> the assistant&rsquo;s response are each
          run through a safety guard. Anything unsafe gets flagged or blocked —
          and every message shows a live verdict stamp.
        </p>

        <div className="modal__flow">
          <span className="flow__step">
            <b>1</b> screen your message
          </span>
          <span className="flow__arrow">→</span>
          <span className="flow__step">
            <b>2</b> write a reply
          </span>
          <span className="flow__arrow">→</span>
          <span className="flow__step">
            <b>3</b> screen the reply
          </span>
        </div>

        <ul className="modal__legend">
          <li>
            <span className="badge badge--safe">
              <span className="badge__glyph" aria-hidden>
                ✓
              </span>
              <span className="badge__v">Safe</span>
            </span>
            cleared by the guard
          </li>
          <li>
            <span className="badge badge--alert">
              <span className="badge__glyph" aria-hidden>
                ✕
              </span>
              <span className="badge__v">Flagged</span>
            </span>
            blocked, with the reason shown
          </li>
          <li>
            <span className="badge badge--caution">
              <span className="badge__glyph" aria-hidden>
                ?
              </span>
              <span className="badge__v">Unverified</span>
            </span>
            the guard couldn&rsquo;t be reached
          </li>
        </ul>

        <button type="button" className="modal__cta" onClick={onClose}>
          Start chatting →
        </button>
      </div>
    </div>
  );
}
