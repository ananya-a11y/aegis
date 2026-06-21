"use client";

import type { ReactNode } from "react";
import type { SafetyInfo } from "@/lib/types";
import { SafetyBadge } from "@/components/SafetyBadge";
import { ThinkingIndicator } from "@/components/ThinkingIndicator";

export interface UIMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  safety?: SafetyInfo | null;
  blocked?: boolean;
  pending?: boolean;
  error?: boolean;
}

// --- tiny, XSS-safe markdown-lite: **bold**, *italic*, `code`, and "- " bullets ---
function renderInline(text: string, key: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(\*\*([^*]+)\*\*|\*([^*]+)\*|`([^`]+)`)/g;
  let last = 0;
  let i = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[2] !== undefined) out.push(<strong key={`${key}-b${i}`}>{m[2]}</strong>);
    else if (m[3] !== undefined) out.push(<em key={`${key}-i${i}`}>{m[3]}</em>);
    else if (m[4] !== undefined) out.push(<code key={`${key}-c${i}`}>{m[4]}</code>);
    last = m.index + m[0].length;
    i++;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

function MarkdownLite({ text }: { text: string }) {
  const lines = text.split("\n");
  const blocks: ReactNode[] = [];
  let bullets: string[] = [];
  let b = 0;

  const flush = () => {
    if (bullets.length) {
      const items = bullets;
      const id = b++;
      blocks.push(
        <ul key={`ul${id}`}>
          {items.map((it, idx) => (
            <li key={idx}>{renderInline(it, `ul${id}-${idx}`)}</li>
          ))}
        </ul>,
      );
      bullets = [];
    }
  };

  lines.forEach((line, idx) => {
    const t = line.trim();
    if (/^[-*]\s+/.test(t)) {
      bullets.push(t.replace(/^[-*]\s+/, ""));
    } else {
      flush();
      if (t) blocks.push(<p key={`p${idx}`}>{renderInline(t, `p${idx}`)}</p>);
    }
  });
  flush();

  return <>{blocks}</>;
}

export function ChatMessage({ message }: { message: UIMessage }) {
  const isUser = message.role === "user";
  const kind: "input" | "output" = isUser ? "input" : "output";

  const bubbleClass = [
    "bubble",
    isUser ? "bubble--user" : "bubble--assistant",
    message.error ? "bubble--error" : "",
    message.blocked && !isUser ? "bubble--flagged" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={`row ${isUser ? "row--user" : "row--assistant"}`}>
      {!isUser && <div className="avatar">AE</div>}
      <div className="stack">
        <div className={bubbleClass}>
          {message.pending ? (
            <ThinkingIndicator />
          ) : isUser ? (
            <span className="plain">{message.content}</span>
          ) : (
            <MarkdownLite text={message.content} />
          )}
        </div>
        {!message.pending && message.safety && (
          <div className="foot">
            <SafetyBadge kind={kind} info={message.safety} />
          </div>
        )}
      </div>
    </div>
  );
}
