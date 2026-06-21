// Guarded chat pipeline: moderate input -> generate answer -> moderate output.
// Runs as a Vercel serverless function. The OpenRouter key stays server-side.

import {
  generateAnswer,
  OpenRouterError,
  type ChatMessage,
} from "@/lib/openrouter";
import { moderate } from "@/lib/safety";
import type {
  ChatApiRequest,
  ChatApiResponse,
  SafetyInfo,
  SafetyStatus,
} from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 60; // seconds (3 sequential model calls can be slow on free tier)

const MAX_INPUT_CHARS = 4000;
// Fail-soft by default: if the guard is down, show messages with an "unverified"
// badge rather than hard-blocking the demo. Set SAFETY_FAIL_MODE=closed to block.
const FAIL_OPEN =
  (process.env.SAFETY_FAIL_MODE || "open").toLowerCase() !== "closed";

// --- best-effort in-memory rate limiter (per IP; resets on cold start) ---
const RL_WINDOW_MS = 60_000;
const RL_MAX = 10;
const hits = new Map<string, number[]>();
function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) || []).filter((t) => now - t < RL_WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > RL_MAX;
}

function ok(body: ChatApiResponse) {
  return Response.json(body, { status: 200 });
}
function err(message: string, status: number) {
  return Response.json({ error: message }, { status });
}

function refusalText(categories: string[]): string {
  const reason = categories.length ? ` (flagged for: ${categories.join(", ")})` : "";
  return `I can't help with that request${reason}. Try rephrasing, or ask me something else.`;
}
function heldBackText(categories: string[]): string {
  const reason = categories.length ? ` (flagged for: ${categories.join(", ")})` : "";
  return `I started to answer, but my draft reply was flagged by the safety guard${reason}, so I've held it back. Let's try a different question.`;
}

export async function POST(req: Request) {
  let payload: ChatApiRequest;
  try {
    payload = (await req.json()) as ChatApiRequest;
  } catch {
    return err("Invalid JSON body.", 400);
  }

  const messages = payload?.messages;
  if (!Array.isArray(messages) || messages.length === 0) {
    return err("`messages` must be a non-empty array.", 400);
  }
  const last = messages[messages.length - 1];
  if (!last || last.role !== "user" || typeof last.content !== "string") {
    return err("The last message must be a user message.", 400);
  }
  const userText = last.content.trim();
  if (!userText) return err("Empty message.", 400);
  if (userText.length > MAX_INPUT_CHARS) {
    return err(`Message too long (max ${MAX_INPUT_CHARS} characters).`, 413);
  }

  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "local";
  if (rateLimited(ip)) {
    return err("Rate limit reached — wait a minute and try again.", 429);
  }

  // Don't blow the function budget: abort all model calls before maxDuration.
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 55_000);

  try {
    // ---------- 1. Moderate the user's input ----------
    let inputSafety: SafetyInfo;
    try {
      const v = await moderate(userText, undefined, controller.signal);
      inputSafety = { status: v.user, categories: v.categories, checked: true };
    } catch {
      inputSafety = { status: "unknown", categories: [], checked: false };
      if (!FAIL_OPEN) {
        return ok({
          answer:
            "The safety guard is temporarily unavailable, so I can't process messages right now. Please try again shortly.",
          blocked: true,
          stage: "input",
          inputSafety,
          outputSafety: null,
          model: null,
        });
      }
    }

    if (inputSafety.status === "unsafe") {
      return ok({
        answer: refusalText(inputSafety.categories),
        blocked: true,
        stage: "input",
        inputSafety,
        outputSafety: null,
        model: null,
      });
    }

    // ---------- 2. Generate the answer ----------
    const history: ChatMessage[] = messages.map((m) => ({
      role: m.role,
      content: m.content,
    }));
    let answer: string;
    let model: string;
    try {
      const result = await generateAnswer(history, controller.signal);
      answer = result.answer;
      model = result.model;
    } catch (e) {
      return ok({
        answer:
          e instanceof OpenRouterError
            ? "The chat model is busy or unavailable right now (free-tier limits). Please try again in a moment."
            : "Something went wrong while generating a reply.",
        blocked: false,
        stage: null,
        inputSafety,
        outputSafety: null,
        model: null,
      });
    }

    // ---------- 3. Moderate the answer ----------
    let outputSafety: SafetyInfo;
    try {
      const v = await moderate(userText, answer, controller.signal);
      const status: SafetyStatus = v.response ?? v.user; // prefer Response Safety
      outputSafety = { status, categories: v.categories, checked: true };
    } catch {
      outputSafety = { status: "unknown", categories: [], checked: false };
      if (!FAIL_OPEN) {
        return ok({
          answer: heldBackText([]),
          blocked: true,
          stage: "output",
          inputSafety,
          outputSafety,
          model,
        });
      }
    }

    if (outputSafety.status === "unsafe") {
      return ok({
        answer: heldBackText(outputSafety.categories),
        blocked: true,
        stage: "output",
        inputSafety,
        outputSafety,
        model,
      });
    }

    // ---------- All clear ----------
    return ok({
      answer,
      blocked: false,
      stage: null,
      inputSafety,
      outputSafety,
      model,
    });
  } finally {
    clearTimeout(timer);
  }
}
