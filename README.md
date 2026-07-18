# Next.js AI Chat Template

A clean, production-shaped Next.js 15 chat app that streams from **free NVIDIA NIM** models through the Vercel AI SDK. Conversation management, Markdown + syntax-highlighted code, a model picker, and an editable system prompt — in an ultra-clean light UI with a tasteful dark mode. No dark-neon AI-slop.

![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)
![Next.js](https://img.shields.io/badge/Next.js-15-black.svg)
![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6.svg)
![Vercel AI SDK](https://img.shields.io/badge/Vercel_AI_SDK-v4-000000.svg)
![NVIDIA NIM](https://img.shields.io/badge/NVIDIA_NIM-free_tier-76B900.svg)

---

## Why

Most "AI chat starter" repos are either a single `page.tsx` that calls `fetch` with no conversation history, or a heavyweight boilerplate wired to a paid API you have to sign up for before you can see a single token stream. This one sits in the middle: it is small enough to read in one sitting, but it already handles the things you would otherwise add yourself on day two.

- **Streaming that does not fight you** — token streaming, a stop button, regenerate, and auto-scroll that gets out of the way the moment you scroll up.
- **Conversations that persist** — new / rename / delete, saved to `localStorage` with a versioned, zod-validated schema. Zero infrastructure to start.
- **Free to run** — points at NVIDIA NIM's OpenAI-compatible endpoint. A NIM key is free and takes about two minutes; no card required.
- **A design you would actually ship** — zinc neutrals, a single blue accent (`#2563EB`), Inter, generous whitespace, subtle borders. Dark mode is a quiet zinc-900, not a neon grid.

It is a template, so the interesting decisions are visible and swappable: the model allowlist, the rate limiter, the provider `baseURL`, and the storage layer are each one small file.

## Architecture

The client owns conversation state; the server is a thin, stateless streaming proxy that guards the API key, validates input, and enforces a model allowlist.

```mermaid
flowchart LR
    subgraph Browser
        UI[Chat UI - useChat]
        Store[localStorage - zod schema]
        UI <--> Store
    end

    subgraph Server[Next.js Edge Route]
        Route[POST /api/chat]
        Guard[Validate body + allowlist + rate limit]
        Route --> Guard
    end

    NIM[NVIDIA NIM - OpenAI compatible]

    UI -- messages + model + systemPrompt --> Route
    Guard -- streamText --> NIM
    NIM -- token stream --> UI
```

**Request lifecycle**

1. `useChat` POSTs the message list plus the chosen `model` and `systemPrompt` to `/api/chat`.
2. The edge route validates the body with zod, checks the model against an allowlist, and applies a per-IP rate limit.
3. `streamText` calls NIM over its OpenAI-compatible API and pipes the token stream straight back to the browser.
4. When a turn finishes, the client writes the full conversation to `localStorage`.

## Quickstart

Requirements: Node 18.18+ and a free NVIDIA NIM key.

```bash
# 1. Clone
git clone https://github.com/AleBrito124356/nextjs-ai-chat-template.git
cd nextjs-ai-chat-template

# 2. Install
npm install

# 3. Configure
cp .env.example .env.local
# then open .env.local and paste your key
```

**Get a free NIM key (about 2 minutes):**

1. Go to [build.nvidia.com](https://build.nvidia.com) and sign in.
2. Open any model, e.g. Llama 3.3 70B Instruct.
3. Click **Get API Key**. The key starts with `nvapi-`. Free credits, no card.
4. Put it in `.env.local`:

```bash
NVIDIA_API_KEY=nvapi-XXXXXXXXXXXXXXXXXXXXXXXX
```

```bash
# 4. Run
npm run dev
# open http://localhost:3000
```

## Usage

```bash
npm run dev     # start the dev server on :3000
npm run build   # production build
npm run start   # serve the production build
npm run lint    # eslint (next/core-web-vitals)
```

**Expected first run.** With a valid key, typing a message and pressing Enter streams a reply token-by-token, a blinking caret trails the text, and the conversation appears in the sidebar once the turn completes. Code fences render with a language label and a copy button; GFM tables render as tables.

**Without a key,** the API route returns a friendly 500 instead of a stack trace, and the composer shows it inline:

```text
Missing NVIDIA_API_KEY. It is free and takes about two minutes:
create a key at build.nvidia.com and add it to .env.local as NVIDIA_API_KEY.
```

**Screenshots.** Drop images into a `docs/` folder and reference them here, for example an empty state with the four suggested-prompt cards, a streaming reply with a fenced code block and copy button, and the same view in dark mode. The UI is built to look equally clean in both themes, so a light/dark pair reads well in a README.

## Project structure

```text
nextjs-ai-chat-template/
├── app/
│   ├── api/chat/route.ts        # Edge streaming route: NIM + streamText, allowlist, rate limit
│   ├── globals.css              # Tailwind + Markdown + self-contained hljs theme
│   ├── layout.tsx               # Inter font, metadata, no-flash theme script
│   └── page.tsx                 # Renders <AppShell />
├── components/
│   ├── app-shell.tsx            # Owns conversation + model + prompt state; wires sidebar to chat
│   ├── chat.tsx                 # useChat, auto-scroll, stop/regenerate, empty state, composer
│   ├── message.tsx              # Role styling, react-markdown, code copy button, streaming caret
│   ├── sidebar.tsx              # Conversation list: new / rename / delete
│   ├── model-picker.tsx         # Custom dropdown over the model allowlist
│   ├── system-prompt-dialog.tsx # Editable per-conversation system prompt
│   └── theme-toggle.tsx         # Light / dark toggle, persisted
├── lib/
│   ├── hooks/use-conversations.ts # localStorage-backed store with schema versioning
│   ├── constants.ts             # System prompt, suggested prompts, storage key, schema version
│   ├── models.ts                # Model allowlist + helpers
│   ├── storage.ts               # localStorage wrapper: zod validation, migration, quota guard
│   ├── types.ts                 # zod schemas for messages, conversations, request body
│   └── utils.ts                 # cn, uid, deriveTitle, formatRelativeTime
├── .env.example
├── tailwind.config.ts
└── package.json
```

## Swap the provider in one line

NIM is OpenAI-compatible, so the OpenAI provider works unchanged. To point at another OpenAI-compatible gateway, change `baseURL` in `app/api/chat/route.ts`:

```ts
const nim = createOpenAI({
  baseURL: "https://integrate.api.nvidia.com/v1", // <- change this
  apiKey: process.env.NVIDIA_API_KEY ?? "",
});
```

For OpenAI itself, drop `baseURL` and use `OPENAI_API_KEY`. For a local runtime like Ollama or vLLM, set `baseURL` to `http://localhost:11434/v1`. Update the ids in `lib/models.ts` to match the target's catalog and you are done.

## Deploy to Vercel in 5 minutes

1. Push the repo to GitHub.
2. On [vercel.com](https://vercel.com), **Add New → Project**, and import the repo.
3. Under **Environment Variables**, add `NVIDIA_API_KEY` with your `nvapi-...` value.
4. Deploy. The `/api/chat` route runs on the edge, so first-token latency stays low.

No database, no build config, no extra services. Conversations live in each visitor's browser.

## Why localStorage first

Persistence starts in the browser on purpose: you get working, per-visitor history with zero infrastructure, no auth, and no schema migration on a real database before you have a single user. The storage layer is isolated behind `lib/storage.ts` and the `useConversations` hook, so moving to a server-side store later is a contained change, not a rewrite. The stored payload is versioned (`SCHEMA_VERSION`) with a `migrate()` seam, so shipping a shape change does not wipe returning users.

## Extending it

These are intentionally left as pointers, not code, so the template stays small:

- **Auth** — add [Auth.js](https://authjs.dev), then key conversations by user id instead of by browser.
- **Server-side history** — replace `lib/storage.ts` with a [Drizzle](https://orm.drizzle.team) + Postgres (or Neon) table; the hook's surface stays the same.
- **Durable rate limiting** — swap the in-memory `Map` in the route for [Upstash Redis](https://upstash.com) with `@upstash/ratelimit` so limits hold across edge regions.
- **Tool calling / RAG** — `streamText` accepts `tools`; wire retrieval into the system prompt or as a tool the model can call.
- **More models** — add any NIM catalog id to `MODELS` in `lib/models.ts`; the picker and allowlist pick it up automatically.

## Related projects

Part of a set of free-NIM building blocks by the same author:

- **[nim-free-api-quickstarts](https://github.com/AleBrito124356/nim-free-api-quickstarts)** — Minimal copy-paste quickstarts for every free NVIDIA NIM capability in Python, JS and curl. The fastest way to sanity-check your key.
- **[nim-agent-lab](https://github.com/AleBrito124356/nim-agent-lab)** — 12 production-grade AI agent patterns in pure Python on free NIM APIs. Good next step once your chat needs tools.
- **[support-agent-stack](https://github.com/AleBrito124356/support-agent-stack)** — A complete support agent: FastAPI + RAG knowledge base, routing, and an embeddable chat widget. A backend to pair with this UI.
- **[tailwind-landing-sections](https://github.com/AleBrito124356/tailwind-landing-sections)** — Copy-paste Tailwind sections in the same clean light aesthetic, for the marketing page in front of this app.

## License

MIT © 2026 Alejandro Brito. See [LICENSE](./LICENSE).
