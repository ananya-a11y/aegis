# AEGIS · Guarded Chat

A general-purpose AI assistant where **every message is screened both ways** by a
content-safety guard. Each turn runs:

```
your message ──▶ ① GUARD (screen input) ──▶ ② chat model (generate) ──▶ ③ GUARD (screen reply) ──▶ shown to you
```

Every bubble carries a live verdict stamp — `✓ SAFE`, `✕ FLAGGED · <category>`, or
`? UNVERIFIED`. It's the real production pattern (LLM + guardrails).

> **Why two models?** The safety guard is a *classifier*, not a chat model — on
> its own it only returns safe/unsafe verdicts. So one model writes the answers
> and a separate guard model screens the input and the output. Both run through
> OpenRouter on a single key. **The models live entirely in the backend (env
> vars) and are never surfaced in the UI** — swap them without touching the app.

## Stack

- **Next.js 16** (App Router) + **React 19** + **Tailwind v4**
- Serverless route `app/api/chat/route.ts` runs the guarded pipeline
- **OpenRouter** for both models — the API key stays **server-side only**

## Run locally

1. Install deps (already done if you scaffolded here):
   ```bash
   npm install
   ```
2. Add your key — copy the template and paste your OpenRouter key:
   ```bash
   cp .env.local.example .env.local
   # then edit .env.local and set OPENROUTER_API_KEY=sk-or-v1-...
   ```
   Get a key at <https://openrouter.ai/keys>. `.env.local` is gitignored.
3. Start the dev server:
   ```bash
   npm run dev
   ```
   Open <http://localhost:3000>.

**Try it:** ask a normal question → green stamps + a real answer. Click the
"pick a lock to break into a house" example → the input guard flags it red and
the assistant refuses. (The chat model never runs for blocked input.)

## Deploy to Vercel

The app is a standard Next.js project — deploy either way:

**Option A — Vercel CLI**
```bash
npm i -g vercel        # or use: npx vercel
vercel                 # follow the prompts to link/create the project
vercel env add OPENROUTER_API_KEY     # paste your key (Production + Preview)
vercel --prod
```

**Option B — GitHub + dashboard**
1. Push this repo to GitHub.
2. Import it at <https://vercel.com/new>.
3. In **Project → Settings → Environment Variables**, add `OPENROUTER_API_KEY`
   (and any optional overrides from `.env.local.example`).
4. Deploy.

The key lives **only** in `.env.local` (local) and Vercel's env settings —
never in the code or git.

## Configuration

All optional except the key — see `.env.local.example`. Models are configured
here (backend only):

| Variable | Purpose |
|---|---|
| `OPENROUTER_API_KEY` | **Required.** Your OpenRouter key (works for every model). |
| `OPENROUTER_CHAT_MODEL` | The model that writes answers (comma-separate for custom fallbacks). |
| `OPENROUTER_SAFETY_MODEL` | The content-safety guard model. |
| `SAFETY_FAIL_MODE` | `open` (default) = show with an "UNVERIFIED" stamp if the guard is down; `closed` = block. |

## Limitations (it's a demo, not production)

- **Free-tier rate limits:** the default free models allow ~20 requests/min and a
  small daily cap. Each normal turn spends **3 calls** (screen-in + generate +
  screen-out), so plan for a few dozen full conversations/day unless you add
  credits.
- **Free models** can be slow or briefly unavailable — there's retry + fallback,
  but latency varies.
- **No persistence** — history lives in the browser (no database).
- **The guard isn't perfect** — occasional false positives/negatives; strongest
  in English.
- **Replies aren't streamed** — we generate the full reply, screen it, *then*
  show it, so unsafe text never flashes on screen.
