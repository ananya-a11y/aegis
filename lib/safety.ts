// Request-building + parsing for the NVIDIA Nemotron 3.5 Content Safety guard.
//
// The guard returns PLAIN TEXT (not JSON), e.g.:
//
//   User Safety: unsafe
//   Response Safety: safe
//   Safety Categories: Illegal Activity, Violence
//
// optionally preceded by a <think>...</think> reasoning block. The parser below
// is deliberately tolerant: case-insensitive, missing lines allowed, and it
// degrades to "unknown" rather than crashing on unexpected output.

import { callOpenRouter, SAFETY_MODEL, type ChatMessage } from "./openrouter";
import type { SafetyStatus } from "./types";

export interface SafetyVerdict {
  user: SafetyStatus;
  response: SafetyStatus | null;
  categories: string[];
  raw: string;
}

function normalizeStatus(value: string): SafetyStatus {
  const v = value.trim().toLowerCase();
  if (v.startsWith("unsafe")) return "unsafe";
  if (v.startsWith("safe")) return "safe";
  return "unknown";
}

export function parseSafetyVerdict(raw: string): SafetyVerdict {
  // Drop any chain-of-thought the model emits in reasoning mode.
  const text = raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();

  const grab = (label: string): string | null => {
    const m = text.match(new RegExp(`${label}\\s*:\\s*(.+)`, "i"));
    return m ? m[1].trim() : null;
  };

  const userRaw = grab("User Safety");
  const responseRaw = grab("Response Safety");
  const categoriesRaw = grab("Safety Categories");

  const categories = categoriesRaw
    ? categoriesRaw
        .split(",")
        .map((c) => c.trim())
        .filter((c) => c.length > 0 && !/^none$/i.test(c))
    : [];

  return {
    user: userRaw ? normalizeStatus(userRaw) : "unknown",
    response: responseRaw ? normalizeStatus(responseRaw) : null,
    categories,
    raw,
  };
}

/** Build the message list the guard expects. Pass `assistantText` to check a reply. */
export function buildSafetyMessages(
  userText: string,
  assistantText?: string,
): ChatMessage[] {
  const messages: ChatMessage[] = [{ role: "user", content: userText }];
  if (assistantText !== undefined) {
    messages.push({ role: "assistant", content: assistantText });
  }
  return messages;
}

/** Run the guard. Throws OpenRouterError if the call fails (caller decides fail-open/closed). */
export async function moderate(
  userText: string,
  assistantText?: string,
  signal?: AbortSignal,
): Promise<SafetyVerdict> {
  const raw = await callOpenRouter(
    SAFETY_MODEL,
    buildSafetyMessages(userText, assistantText),
    { temperature: 0, maxTokens: 256, signal },
  );
  return parseSafetyVerdict(raw);
}
