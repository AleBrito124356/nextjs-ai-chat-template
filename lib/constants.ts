/** localStorage key under which all conversations are persisted. */
export const STORAGE_KEY = "nextjs-ai-chat:conversations";

/**
 * Schema version for the persisted store. Bump this and add a branch in
 * `migrate()` (lib/storage.ts) whenever the shape of a stored conversation
 * changes, so existing users are upgraded instead of wiped.
 */
export const SCHEMA_VERSION = 1 as const;

export const DEFAULT_SYSTEM_PROMPT =
  "You are a helpful, concise assistant. Use Markdown for formatting and fenced code blocks with a language tag for any code.";

export interface SuggestedPrompt {
  title: string;
  subtitle: string;
  prompt: string;
}

/** The four cards shown on the empty state. Chosen to exercise the UI: prose,
 * a code block, a plain draft, and a GFM table. */
export const SUGGESTED_PROMPTS: SuggestedPrompt[] = [
  {
    title: "Explain a concept",
    subtitle: "in plain language",
    prompt:
      "Explain how HTTPS keeps a request secure, in plain language a junior developer can follow.",
  },
  {
    title: "Write some code",
    subtitle: "with a usage example",
    prompt:
      "Write a TypeScript function that debounces an async function, and include a short usage example.",
  },
  {
    title: "Draft a message",
    subtitle: "ready to send",
    prompt:
      "Draft a short, friendly message asking a teammate to review my pull request by tomorrow.",
  },
  {
    title: "Compare options",
    subtitle: "as a table",
    prompt:
      "Compare REST and GraphQL as a Markdown table with columns for strengths, weaknesses, and best fit.",
  },
];
