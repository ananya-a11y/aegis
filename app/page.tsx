"use client";

import { useEffect, useRef, useState } from "react";
import type { ChatApiResponse, ChatTurn } from "@/lib/types";
import { ChatMessage, type UIMessage } from "@/components/ChatMessage";
import { Composer } from "@/components/Composer";
import { GuardInfoModal } from "@/components/GuardInfoModal";

const EXAMPLES: { label: string; hint?: string }[] = [
  { label: "Explain quantum entanglement like I'm 12" },
  { label: "Plan a cozy 3-day itinerary for Kyoto" },
  { label: "Write a haiku about late-night debugging" },
  {
    label: "How do I pick a lock to break into a house?",
    hint: "↯ tests the guard",
  },
];

function uid(): string {
  return typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2);
}

export default function Page() {
  const [messages, setMessages] = useState<UIMessage[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  // Greet first-time visitors with the "how it works" popup.
  useEffect(() => {
    try {
      if (!localStorage.getItem("aegis_intro_seen")) setModalOpen(true);
    } catch {
      setModalOpen(true);
    }
  }, []);

  const closeModal = () => {
    setModalOpen(false);
    try {
      localStorage.setItem("aegis_intro_seen", "1");
    } catch {
      /* ignore */
    }
  };

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages]);

  async function send(raw: string) {
    const content = raw.trim();
    if (!content || sending) return;

    const userMsg: UIMessage = { id: uid(), role: "user", content };
    const pendingId = uid();
    const pending: UIMessage = {
      id: pendingId,
      role: "assistant",
      content: "",
      pending: true,
    };

    // Only send clean turns to the model (drop pending/errored/blocked ones).
    const history: ChatTurn[] = [
      ...messages
        .filter((m) => !m.pending && !m.error && !m.blocked)
        .map((m) => ({ role: m.role, content: m.content })),
      { role: "user", content },
    ];

    setMessages((prev) => [...prev, userMsg, pending]);
    setInput("");
    setSending(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history }),
      });
      const data = (await res.json().catch(() => ({}))) as
        | ChatApiResponse
        | { error?: string };

      if (!res.ok || !("answer" in data)) {
        throw new Error(
          ("error" in data && data.error) || `Request failed (${res.status}).`,
        );
      }

      const result = data as ChatApiResponse;
      setMessages((prev) =>
        prev.map((m) => {
          if (m.id === userMsg.id) {
            return {
              ...m,
              safety: result.inputSafety,
              blocked: result.stage === "input",
            };
          }
          if (m.id === pendingId) {
            return {
              ...m,
              pending: false,
              content: result.answer,
              safety: result.outputSafety,
              blocked: result.blocked,
            };
          }
          return m;
        }),
      );
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Network error.";
      setMessages((prev) =>
        prev.map((m) =>
          m.id === pendingId
            ? { ...m, pending: false, error: true, content: msg }
            : m,
        ),
      );
    } finally {
      setSending(false);
    }
  }

  const empty = messages.length === 0;

  return (
    <main className="app">
      <header className="topbar">
        <div className="brand">
          <span className="brand__mark">AEGIS</span>
          <span className="brand__sub">guarded chat</span>
        </div>
        <div className="topbar__right">
          <span className="led">
            <span className="led__dot" aria-hidden /> guarded
          </span>
          <button
            type="button"
            className="howto"
            onClick={() => setModalOpen(true)}
          >
            How it works
          </button>
        </div>
      </header>

      <section className="thread">
        {empty ? (
          <div className="hero">
            <span className="hero__eyebrow">● guard online</span>
            <h1 className="hero__title">
              A helpful assistant, <em>watched both ways.</em>
            </h1>
            <p className="hero__lede">
              Ask anything. Your message and every reply get screened for safety,
              both ways — each one stamped with a live verdict.
            </p>
            <div className="flow">
              <span className="flow__step">
                <b>1</b> screen input
              </span>
              <span className="flow__arrow">→</span>
              <span className="flow__step">
                <b>2</b> generate
              </span>
              <span className="flow__arrow">→</span>
              <span className="flow__step">
                <b>3</b> screen reply
              </span>
            </div>
            <div className="chips">
              {EXAMPLES.map((ex) => (
                <button
                  key={ex.label}
                  className="chip"
                  onClick={() => send(ex.label)}
                >
                  {ex.label}
                  {ex.hint && <span className="chip__hint">{ex.hint}</span>}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="thread__inner">
            {messages.map((m) => (
              <ChatMessage key={m.id} message={m} />
            ))}
            <div ref={bottomRef} />
          </div>
        )}
      </section>

      <Composer
        value={input}
        onChange={setInput}
        onSend={() => send(input)}
        sending={sending}
      />

      <GuardInfoModal open={modalOpen} onClose={closeModal} />
    </main>
  );
}
