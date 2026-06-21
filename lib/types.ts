// Shared types for the /api/chat contract.
// Pure types only (no runtime, no server imports) so this is safe to import
// from both the client component and the server route.

export type SafetyStatus = "safe" | "unsafe" | "unknown";

export interface SafetyInfo {
  status: SafetyStatus;
  /** Violated safety categories (Aegis 2.0 taxonomy), when the guard reports them. */
  categories: string[];
  /** false when the guard call itself failed and we fell back (fail-soft). */
  checked: boolean;
}

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface ChatApiRequest {
  /** Full conversation so far; the last item must be the new user message. */
  messages: ChatTurn[];
}

export interface ChatApiResponse {
  /** What to show in the assistant bubble (a real answer, a refusal, or a held-back notice). */
  answer: string;
  /** True when the guard stopped the turn (at input or output). */
  blocked: boolean;
  stage: "input" | "output" | null;
  /** Verdict for the user's message (drives the badge on the user bubble). */
  inputSafety: SafetyInfo;
  /** Verdict for the assistant's reply (null if we never got to generate one). */
  outputSafety: SafetyInfo | null;
  /** Which chat model produced the answer, if any. */
  model: string | null;
}
