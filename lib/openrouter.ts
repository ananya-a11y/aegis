// Server-only transport + model config for OpenRouter.
// The API key is read from process.env here and NEVER reaches the browser.

export type ChatRole = "system" | "user" | "assistant";

export interface ChatMessage {
  role: ChatRole;
  content: string;
}

const ENDPOINT = "https://openrouter.ai/api/v1/chat/completions";

/** NVIDIA Nemotron 3.5 Content Safety — the guardrail model (your key's model). */
export const SAFETY_MODEL =
  process.env.OPENROUTER_SAFETY_MODEL ||
  "nvidia/nemotron-3.5-content-safety:free";

const DEFAULT_CHAT_MODELS = [
  "nvidia/nemotron-3-super-120b-a12b:free",
  "meta-llama/llama-3.3-70b-instruct:free",
  "nvidia/nemotron-3-nano-30b-a3b:free",
];

// Chat models tried in order (first that succeeds wins). A user-supplied
// OPENROUTER_CHAT_MODEL (comma-separated allowed) takes priority; the defaults
// remain as fallbacks for when a free model is rate-limited or unavailable.
export const CHAT_MODELS: string[] = [
  ...new Set([
    ...(process.env.OPENROUTER_CHAT_MODEL || "")
      .split(",")
      .map((m) => m.trim())
      .filter(Boolean),
    ...DEFAULT_CHAT_MODELS,
  ]),
];

const SYSTEM_PROMPT =
  "You are a helpful, friendly, general-purpose assistant. " +
  "Answer clearly and concisely, using Markdown when it improves readability. " +
  "If you are unsure or don't know something, say so honestly. " +
  "If a request is genuinely harmful, politely decline and suggest a safe alternative.";

export class OpenRouterError extends Error {
  status?: number;
  constructor(message: string, status?: number) {
    super(message);
    this.name = "OpenRouterError";
    this.status = status;
  }
}

interface CallOpts {
  temperature?: number;
  maxTokens?: number;
  signal?: AbortSignal;
}

/** Low-level call to a single OpenRouter model. Throws OpenRouterError on failure. */
export async function callOpenRouter(
  model: string,
  messages: ChatMessage[],
  opts: CallOpts = {},
): Promise<string> {
  const apiKey = process.env.OPENROUTER_API_KEY;
  if (!apiKey) {
    throw new OpenRouterError(
      "OPENROUTER_API_KEY is not set. Add it to .env.local (local) or your Vercel project's Environment Variables.",
    );
  }

  const res = await fetch(ENDPOINT, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      // Attribution headers recommended by OpenRouter (helps with free-tier routing).
      "HTTP-Referer": process.env.OPENROUTER_SITE_URL || "http://localhost:3000",
      "X-Title": process.env.OPENROUTER_SITE_NAME || "Guarded Chatbot",
    },
    body: JSON.stringify({
      model,
      messages,
      temperature: opts.temperature ?? 0.7,
      max_tokens: opts.maxTokens ?? 800,
    }),
    signal: opts.signal,
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new OpenRouterError(
      `OpenRouter "${model}" failed: ${res.status} ${res.statusText} ${detail.slice(0, 300)}`,
      res.status,
    );
  }

  const data = (await res.json()) as {
    choices?: { message?: { content?: string | null } }[];
    error?: { message?: string };
  };

  if (data.error) {
    throw new OpenRouterError(
      `OpenRouter "${model}" error: ${data.error.message ?? "unknown error"}`,
    );
  }

  const content = data.choices?.[0]?.message?.content;
  if (typeof content !== "string" || content.trim() === "") {
    throw new OpenRouterError(`OpenRouter "${model}" returned an empty response.`);
  }
  return content.trim();
}

export interface GenerateResult {
  answer: string;
  model: string;
}

/** Generate an assistant reply, trying each chat model in order until one works. */
export async function generateAnswer(
  history: ChatMessage[],
  signal?: AbortSignal,
): Promise<GenerateResult> {
  const messages: ChatMessage[] = [
    { role: "system", content: SYSTEM_PROMPT },
    ...history,
  ];

  let lastError: unknown;
  for (const model of CHAT_MODELS) {
    try {
      const answer = await callOpenRouter(model, messages, {
        temperature: 0.7,
        maxTokens: 800,
        signal,
      });
      return { answer, model };
    } catch (err) {
      lastError = err;
      if (signal?.aborted) break; // caller timed out — stop trying fallbacks
    }
  }
  throw lastError instanceof Error
    ? lastError
    : new OpenRouterError("All chat models failed.");
}
