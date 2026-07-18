"use client";

import { useChat } from "ai/react";
import type { Message as AIMessage } from "ai";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import {
  ArrowDown,
  Menu,
  RefreshCw,
  Send,
  Settings2,
  Sparkles,
  Square,
} from "lucide-react";
import { Message } from "./message";
import { ModelPicker } from "./model-picker";
import { SystemPromptDialog } from "./system-prompt-dialog";
import { ThemeToggle } from "./theme-toggle";
import { SUGGESTED_PROMPTS } from "@/lib/constants";
import type { Conversation, StoredMessage } from "@/lib/types";
import { cn } from "@/lib/utils";

export interface ChatProps {
  activeId: string | null;
  getConversation: (id: string | null) => Conversation | undefined;
  model: string;
  systemPrompt: string;
  onModelChange: (model: string) => void;
  onSystemPromptChange: (prompt: string) => void;
  onUpdateMessages: (id: string, messages: StoredMessage[]) => void;
  onCreateFromMessages: (
    messages: StoredMessage[],
    model: string,
    systemPrompt: string,
  ) => string;
  onToggleSidebar: () => void;
}

/** Convert AI SDK messages to the persisted shape (roles we store, plain text). */
function toStored(messages: AIMessage[]): StoredMessage[] {
  const stored: StoredMessage[] = [];
  for (const m of messages) {
    if (m.role !== "user" && m.role !== "assistant" && m.role !== "system") continue;
    stored.push({
      id: m.id,
      role: m.role,
      content: typeof m.content === "string" ? m.content : "",
      createdAt: m.createdAt ? new Date(m.createdAt).getTime() : Date.now(),
    });
  }
  return stored;
}

/** Convert persisted messages back into AI SDK messages for `setMessages`. */
function toAI(messages: StoredMessage[]): AIMessage[] {
  return messages.map((m) => ({
    id: m.id,
    role: m.role,
    content: m.content,
    createdAt: m.createdAt ? new Date(m.createdAt) : undefined,
  }));
}

/** Pull a readable message out of the useChat error, which is often the raw
 * JSON body returned by our API route. */
function friendlyError(error: Error | undefined): string | null {
  if (!error) return null;
  const message = error.message?.trim();
  if (!message) return "Something went wrong. Please try again.";
  try {
    const parsed = JSON.parse(message);
    if (parsed && typeof parsed.error === "string") return parsed.error;
  } catch {
    // Not JSON; use the raw message.
  }
  return message;
}

export function Chat({
  activeId,
  getConversation,
  model,
  systemPrompt,
  onModelChange,
  onSystemPromptChange,
  onUpdateMessages,
  onCreateFromMessages,
  onToggleSidebar,
}: ChatProps) {
  const [promptDialogOpen, setPromptDialogOpen] = useState(false);

  const {
    messages,
    input,
    handleInputChange,
    handleSubmit,
    isLoading,
    error,
    reload,
    stop,
    append,
    setMessages,
  } = useChat({
    api: "/api/chat",
  });

  // The body sent with each request. Kept in a ref so the submit helpers always
  // read the latest model / system prompt without re-creating callbacks.
  const bodyRef = useRef({ model, systemPrompt });
  bodyRef.current = { model, systemPrompt };

  const formRef = useRef<HTMLFormElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [autoScroll, setAutoScroll] = useState(true);

  // Auto-grow the composer with its content, capped at max-h-48 (192px).
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 192)}px`;
  }, [input]);

  // Load the active conversation's messages when it changes. Depends only on
  // activeId so it does not fight the persistence effect below.
  useEffect(() => {
    const conversation = getConversation(activeId);
    setMessages(conversation ? toAI(conversation.messages) : []);
    setAutoScroll(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId]);

  // Persist only on the falling edge of `isLoading` (a stream just finished),
  // so we write once per turn instead of on every streamed token, and never
  // when simply loading a conversation.
  const wasLoading = useRef(false);
  useEffect(() => {
    const finished = wasLoading.current && !isLoading;
    wasLoading.current = isLoading;
    if (!finished) return;
    if (messages.length === 0) return;

    const stored = toStored(messages);
    if (activeId) {
      onUpdateMessages(activeId, stored);
    } else {
      // First completed turn of a brand-new chat: create the conversation now.
      onCreateFromMessages(stored, bodyRef.current.model, bodyRef.current.systemPrompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading, messages, activeId]);

  // Auto-scroll to the newest content unless the user has scrolled up.
  useEffect(() => {
    if (!autoScroll) return;
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, autoScroll]);

  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    setAutoScroll(nearBottom);
  }, []);

  function scrollToBottom() {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
    setAutoScroll(true);
  }

  const requestBody = useCallback(
    () => ({ model: bodyRef.current.model, systemPrompt: bodyRef.current.systemPrompt }),
    [],
  );

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!input.trim() || isLoading) return;
    setAutoScroll(true);
    handleSubmit(e, { body: requestBody() });
  }

  function sendPrompt(text: string) {
    if (isLoading) return;
    setAutoScroll(true);
    void append({ role: "user", content: text }, { body: requestBody() });
  }

  function regenerate() {
    if (isLoading) return;
    setAutoScroll(true);
    void reload({ body: requestBody() });
  }

  function onTextareaKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      formRef.current?.requestSubmit();
    }
  }

  const errorMessage = friendlyError(error);
  const activeTitle = getConversation(activeId)?.title;
  const isEmpty = messages.length === 0;
  const lastMessage = messages[messages.length - 1];
  const canRegenerate = !isLoading && messages.some((m) => m.role === "assistant");

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-white dark:bg-zinc-950">
      {/* Header */}
      <header className="flex items-center gap-2 border-b border-zinc-200 px-3 py-2.5 sm:px-4 dark:border-zinc-800">
        <button
          type="button"
          onClick={onToggleSidebar}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 text-zinc-600 hover:bg-zinc-100 md:hidden dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
          aria-label="Open sidebar"
        >
          <Menu className="h-4 w-4" />
        </button>

        <div className="mr-auto min-w-0">
          <h1 className="truncate text-sm font-semibold text-zinc-800 dark:text-zinc-100">
            {activeTitle ?? "New chat"}
          </h1>
        </div>

        <ModelPicker value={model} onChange={onModelChange} disabled={isLoading} />
        <button
          type="button"
          onClick={() => setPromptDialogOpen(true)}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200 text-zinc-600 hover:bg-zinc-100 dark:border-zinc-800 dark:text-zinc-300 dark:hover:bg-zinc-800"
          aria-label="Edit system prompt"
          title="System prompt"
        >
          <Settings2 className="h-4 w-4" />
        </button>
        <ThemeToggle />
      </header>

      {/* Messages */}
      <div className="relative min-h-0 flex-1">
        <div
          ref={scrollRef}
          onScroll={handleScroll}
          className="scrollbar-thin h-full overflow-y-auto"
        >
          {isEmpty ? (
            <EmptyState onPick={sendPrompt} disabled={isLoading} />
          ) : (
            <div className="mx-auto max-w-3xl divide-y divide-zinc-100 pb-6 dark:divide-zinc-900">
              {messages.map((m, i) => (
                <Message
                  key={m.id}
                  role={m.role === "assistant" ? "assistant" : "user"}
                  content={typeof m.content === "string" ? m.content : ""}
                  isStreaming={
                    isLoading &&
                    i === messages.length - 1 &&
                    lastMessage?.role === "assistant"
                  }
                />
              ))}
            </div>
          )}
        </div>

        {!autoScroll && !isEmpty ? (
          <button
            type="button"
            onClick={scrollToBottom}
            className="absolute bottom-4 left-1/2 -translate-x-1/2 inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-600 shadow-md hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            <ArrowDown className="h-3.5 w-3.5" />
            Jump to latest
          </button>
        ) : null}
      </div>

      {/* Composer */}
      <div className="border-t border-zinc-200 bg-white px-3 py-3 sm:px-4 dark:border-zinc-800 dark:bg-zinc-950">
        <div className="mx-auto max-w-3xl">
          {errorMessage ? (
            <div className="mb-2 flex items-start justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
              <span className="min-w-0">{errorMessage}</span>
              <button
                type="button"
                onClick={regenerate}
                className="shrink-0 font-medium underline underline-offset-2"
              >
                Retry
              </button>
            </div>
          ) : null}

          <div className="mb-2 flex items-center justify-center gap-2">
            {isLoading ? (
              <button
                type="button"
                onClick={stop}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                <Square className="h-3.5 w-3.5" />
                Stop
              </button>
            ) : canRegenerate ? (
              <button
                type="button"
                onClick={regenerate}
                className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:bg-zinc-800"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Regenerate
              </button>
            ) : null}
          </div>

          <form ref={formRef} onSubmit={onSubmit} className="flex items-end gap-2">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={handleInputChange}
              onKeyDown={onTextareaKeyDown}
              rows={1}
              placeholder="Send a message..."
              className="scrollbar-thin max-h-48 min-h-[2.75rem] flex-1 resize-none rounded-xl border border-zinc-200 bg-white px-4 py-3 text-sm text-zinc-800 outline-none transition-colors placeholder:text-zinc-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-100"
            />
            <button
              type="submit"
              disabled={!input.trim() || isLoading}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-600 text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-40"
              aria-label="Send message"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>

          <p className="mt-2 text-center text-xs text-zinc-400">
            Enter to send, Shift + Enter for a new line.
          </p>
        </div>
      </div>

      <SystemPromptDialog
        open={promptDialogOpen}
        value={systemPrompt}
        onClose={() => setPromptDialogOpen(false)}
        onSave={onSystemPromptChange}
      />
    </div>
  );
}

function EmptyState({
  onPick,
  disabled,
}: {
  onPick: (prompt: string) => void;
  disabled: boolean;
}) {
  return (
    <div className="mx-auto flex h-full max-w-2xl flex-col items-center justify-center px-4 py-10">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600 text-white">
        <Sparkles className="h-6 w-6" />
      </div>
      <h2 className="text-lg font-semibold text-zinc-800 dark:text-zinc-100">
        How can I help?
      </h2>
      <p className="mt-1 text-center text-sm text-zinc-500">
        Ask anything, or start with one of these.
      </p>

      <div className="mt-6 grid w-full grid-cols-1 gap-2.5 sm:grid-cols-2">
        {SUGGESTED_PROMPTS.map((suggestion) => (
          <button
            key={suggestion.title}
            type="button"
            disabled={disabled}
            onClick={() => onPick(suggestion.prompt)}
            className={cn(
              "rounded-xl border border-zinc-200 bg-white p-3.5 text-left transition-colors hover:border-zinc-300 hover:bg-zinc-50 disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-zinc-700 dark:hover:bg-zinc-800",
            )}
          >
            <div className="text-sm font-medium text-zinc-800 dark:text-zinc-100">
              {suggestion.title}
            </div>
            <div className="text-xs text-zinc-500">{suggestion.subtitle}</div>
          </button>
        ))}
      </div>
    </div>
  );
}
