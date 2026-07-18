import { createOpenAI } from "@ai-sdk/openai";
import { streamText, type CoreMessage } from "ai";
import { DEFAULT_SYSTEM_PROMPT } from "@/lib/constants";
import { DEFAULT_MODEL, isAllowedModel } from "@/lib/models";
import { chatRequestSchema } from "@/lib/types";

// Stream from the edge: low latency, no cold Node server to spin up.
export const runtime = "edge";
// Give long generations room to finish (seconds). Vercel caps this per plan.
export const maxDuration = 30;

/**
 * NVIDIA NIM exposes an OpenAI-compatible API, so the OpenAI provider works
 * unchanged once we point baseURL at the NIM gateway. Swapping provider is a
 * one-line change here (see the README "swap providers" section).
 */
const nim = createOpenAI({
  baseURL: "https://integrate.api.nvidia.com/v1",
  apiKey: process.env.NVIDIA_API_KEY ?? "",
});

// Pick the server-side default: the env override if it is in the allowlist,
// otherwise the built-in default.
const SERVER_DEFAULT_MODEL = isAllowedModel(process.env.NIM_MODEL)
  ? (process.env.NIM_MODEL as string)
  : DEFAULT_MODEL;

/**
 * Naive in-memory rate limit, keyed by client IP. This is per-instance and
 * resets on redeploy, which is fine for local dev and a hobby deploy. For
 * anything real, swap this Map for a shared store — e.g. Upstash Redis with
 * `@upstash/ratelimit` — so the limit holds across edge regions and restarts.
 */
const RATE_LIMIT = 20; // requests
const WINDOW_MS = 60_000; // per minute
const hits = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): {
  ok: boolean;
  remaining: number;
  resetAt: number;
} {
  const now = Date.now();
  const entry = hits.get(ip);
  if (!entry || entry.resetAt < now) {
    const resetAt = now + WINDOW_MS;
    hits.set(ip, { count: 1, resetAt });
    return { ok: true, remaining: RATE_LIMIT - 1, resetAt };
  }
  entry.count += 1;
  const ok = entry.count <= RATE_LIMIT;
  return { ok, remaining: Math.max(0, RATE_LIMIT - entry.count), resetAt: entry.resetAt };
}

function json(body: unknown, status: number, extraHeaders: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...extraHeaders },
  });
}

export async function POST(req: Request): Promise<Response> {
  if (!process.env.NVIDIA_API_KEY) {
    return json(
      {
        error:
          "Missing NVIDIA_API_KEY. It is free and takes about two minutes: create a key at build.nvidia.com and add it to .env.local as NVIDIA_API_KEY.",
      },
      500,
    );
  }

  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip") ||
    "anonymous";

  const limit = checkRateLimit(ip);
  if (!limit.ok) {
    const retryAfter = Math.max(1, Math.ceil((limit.resetAt - Date.now()) / 1000));
    return json(
      { error: `Rate limit reached. Try again in ${retryAfter}s.` },
      429,
      { "retry-after": String(retryAfter) },
    );
  }

  let payload: unknown;
  try {
    payload = await req.json();
  } catch {
    return json({ error: "Request body must be valid JSON." }, 400);
  }

  const parsed = chatRequestSchema.safeParse(payload);
  if (!parsed.success) {
    return json(
      { error: "Invalid request body.", details: parsed.error.flatten() },
      400,
    );
  }

  const { messages, model, systemPrompt } = parsed.data;

  // Only ever call a model from the allowlist.
  const selectedModel = isAllowedModel(model) ? model : SERVER_DEFAULT_MODEL;
  const system =
    typeof systemPrompt === "string" && systemPrompt.trim().length > 0
      ? systemPrompt
      : DEFAULT_SYSTEM_PROMPT;

  // Normalise the validated body into typed CoreMessages. The system prompt is
  // passed separately, so only user/assistant turns belong in this list.
  const coreMessages: CoreMessage[] = messages.map((m) => ({
    role: m.role === "assistant" ? "assistant" : m.role === "system" ? "system" : "user",
    content: m.content,
  })) as CoreMessage[];

  try {
    const result = streamText({
      model: nim(selectedModel),
      system,
      messages: coreMessages,
      temperature: 0.7,
    });

    // Streams tokens back in the Vercel AI data-stream protocol that useChat
    // understands. getErrorMessage surfaces provider errors to the client.
    return result.toDataStreamResponse({
      getErrorMessage: (error) =>
        error instanceof Error ? error.message : "The model request failed.",
    });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unexpected error contacting the model.";
    return json({ error: message }, 502);
  }
}
