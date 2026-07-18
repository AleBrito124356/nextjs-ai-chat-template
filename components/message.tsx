"use client";

import { memo, useState, type ComponentPropsWithoutRef } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import { Check, Copy, Sparkles, User } from "lucide-react";
import { cn } from "@/lib/utils";
import type { MessageRole } from "@/lib/types";

/** Recursively collect the raw text of a hast node so we can copy the source
 * code (the rendered children are highlighted spans, not plain text). */
function nodeText(node: unknown): string {
  if (!node || typeof node !== "object") return "";
  const n = node as { type?: string; value?: string; children?: unknown[] };
  if (n.type === "text") return n.value ?? "";
  if (Array.isArray(n.children)) return n.children.map(nodeText).join("");
  return "";
}

/** Read the language tag off a fenced block's <code class="language-xxx">. */
function codeLanguage(node: unknown): string {
  const n = node as { children?: Array<{ tagName?: string; properties?: { className?: unknown } }> };
  const code = n?.children?.find((c) => c.tagName === "code");
  const className = code?.properties?.className;
  const classes = Array.isArray(className) ? (className as string[]) : [];
  const lang = classes.find((c) => typeof c === "string" && c.startsWith("language-"));
  return lang ? lang.replace("language-", "") : "text";
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Clipboard can be blocked (insecure context); fail quietly.
    }
  }
  return (
    <button
      type="button"
      onClick={copy}
      className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 text-xs text-zinc-500 transition-colors hover:bg-zinc-200/70 hover:text-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800 dark:hover:text-zinc-100"
      aria-label={copied ? "Copied" : "Copy code"}
    >
      {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      {copied ? "Copied" : "Copy"}
    </button>
  );
}

// react-markdown passes the hast `node` to component overrides; extend props.
type WithNode<T> = T & { node?: unknown };

function Pre({ node, children }: WithNode<ComponentPropsWithoutRef<"pre">>) {
  const raw = nodeText(node);
  const lang = codeLanguage(node);
  return (
    <div className="my-4 overflow-hidden rounded-lg border border-zinc-200 dark:border-zinc-800">
      <div className="flex items-center justify-between border-b border-zinc-200 bg-zinc-50 px-3 py-1.5 dark:border-zinc-800 dark:bg-zinc-900/60">
        <span className="font-mono text-xs text-zinc-500">{lang}</span>
        <CopyButton text={raw} />
      </div>
      <pre className="scrollbar-thin overflow-x-auto bg-white p-4 dark:bg-zinc-950">
        {children}
      </pre>
    </div>
  );
}

function CodeInline({
  node,
  className,
  children,
  ...props
}: WithNode<ComponentPropsWithoutRef<"code">>) {
  void node; // Not a DOM attribute; keep it off the element.
  const isBlock = typeof className === "string" && className.includes("language-");
  if (isBlock) {
    return (
      <code className={className} {...props}>
        {children}
      </code>
    );
  }
  return (
    <code className="md-inline-code" {...props}>
      {children}
    </code>
  );
}

function Anchor({
  node,
  children,
  ...props
}: WithNode<ComponentPropsWithoutRef<"a">>) {
  void node;
  return (
    <a target="_blank" rel="noreferrer noopener" {...props}>
      {children}
    </a>
  );
}

const markdownComponents: Components = {
  pre: Pre as Components["pre"],
  code: CodeInline as Components["code"],
  a: Anchor as Components["a"],
};

export interface MessageProps {
  role: MessageRole;
  content: string;
  isStreaming?: boolean;
}

function Avatar({ role }: { role: MessageRole }) {
  const isUser = role === "user";
  return (
    <div
      className={cn(
        "flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
        isUser
          ? "bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
          : "bg-blue-600 text-white",
      )}
      aria-hidden="true"
    >
      {isUser ? <User className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />}
    </div>
  );
}

export const Message = memo(function Message({
  role,
  content,
  isStreaming = false,
}: MessageProps) {
  const isUser = role === "user";
  return (
    <div className="animate-fade-in flex gap-3 px-4 py-5 sm:px-6">
      <Avatar role={role} />
      <div className="min-w-0 flex-1 pt-0.5">
        <div className="mb-1 text-xs font-medium text-zinc-500">
          {isUser ? "You" : "Assistant"}
        </div>
        {isUser ? (
          <p className="whitespace-pre-wrap break-words text-[0.9375rem] leading-7 text-zinc-800 dark:text-zinc-100">
            {content}
          </p>
        ) : (
          <div className="markdown text-zinc-800 dark:text-zinc-100">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              rehypePlugins={[rehypeHighlight]}
              components={markdownComponents}
            >
              {content}
            </ReactMarkdown>
            {isStreaming ? <span className="stream-caret" aria-hidden="true" /> : null}
          </div>
        )}
      </div>
    </div>
  );
});
