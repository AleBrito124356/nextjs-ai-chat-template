"use client";

import { useEffect, useRef, useState } from "react";
import {
  Check,
  MessageSquarePlus,
  Pencil,
  Trash2,
  X,
} from "lucide-react";
import { cn, formatRelativeTime } from "@/lib/utils";
import type { Conversation } from "@/lib/types";

export interface SidebarProps {
  conversations: Conversation[];
  activeId: string | null;
  hydrated: boolean;
  open: boolean;
  onClose: () => void;
  onNewChat: () => void;
  onSelect: (id: string) => void;
  onRename: (id: string, title: string) => void;
  onDelete: (id: string) => void;
}

export function Sidebar({
  conversations,
  activeId,
  hydrated,
  open,
  onClose,
  onNewChat,
  onSelect,
  onRename,
  onDelete,
}: SidebarProps) {
  return (
    <>
      {/* Mobile scrim */}
      {open ? (
        <div
          className="fixed inset-0 z-30 bg-zinc-900/40 md:hidden"
          onClick={onClose}
          aria-hidden="true"
        />
      ) : null}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 flex w-72 flex-col border-r border-zinc-200 bg-zinc-50 transition-transform duration-200 md:static md:z-auto md:translate-x-0 dark:border-zinc-800 dark:bg-zinc-900",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex items-center justify-between px-4 py-4">
          <span className="text-sm font-semibold text-zinc-800 dark:text-zinc-100">
            Conversations
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-zinc-400 hover:bg-zinc-200 hover:text-zinc-700 md:hidden dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
            aria-label="Close sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-3">
          <button
            type="button"
            onClick={onNewChat}
            className="flex w-full items-center gap-2 rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700"
          >
            <MessageSquarePlus className="h-4 w-4" />
            New chat
          </button>
        </div>

        <nav className="scrollbar-thin mt-3 flex-1 overflow-y-auto px-2 pb-3">
          {!hydrated ? (
            <ul className="space-y-1 px-1" aria-hidden="true">
              {[0, 1, 2].map((i) => (
                <li
                  key={i}
                  className="h-11 animate-pulse rounded-lg bg-zinc-200/70 dark:bg-zinc-800/70"
                />
              ))}
            </ul>
          ) : conversations.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-zinc-400">
              No conversations yet. Start a new chat to begin.
            </p>
          ) : (
            <ul className="space-y-0.5">
              {conversations.map((conversation) => (
                <SidebarItem
                  key={conversation.id}
                  conversation={conversation}
                  active={conversation.id === activeId}
                  onSelect={onSelect}
                  onRename={onRename}
                  onDelete={onDelete}
                />
              ))}
            </ul>
          )}
        </nav>

        <div className="border-t border-zinc-200 px-4 py-3 text-xs text-zinc-400 dark:border-zinc-800">
          Saved in this browser
        </div>
      </aside>
    </>
  );
}

interface SidebarItemProps {
  conversation: Conversation;
  active: boolean;
  onSelect: (id: string) => void;
  onRename: (id: string, title: string) => void;
  onDelete: (id: string) => void;
}

function SidebarItem({
  conversation,
  active,
  onSelect,
  onRename,
  onDelete,
}: SidebarItemProps) {
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [draft, setDraft] = useState(conversation.title);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (editing) {
      setDraft(conversation.title);
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [editing, conversation.title]);

  function commitRename() {
    onRename(conversation.id, draft);
    setEditing(false);
  }

  if (editing) {
    return (
      <li>
        <div className="flex items-center gap-1 rounded-lg bg-white px-2 py-1.5 dark:bg-zinc-950">
          <input
            ref={inputRef}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") commitRename();
              if (e.key === "Escape") setEditing(false);
            }}
            className="min-w-0 flex-1 bg-transparent text-sm text-zinc-800 outline-none dark:text-zinc-100"
          />
          <button
            type="button"
            onClick={commitRename}
            className="rounded p-1 text-zinc-400 hover:text-blue-600"
            aria-label="Save name"
          >
            <Check className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="rounded p-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
            aria-label="Cancel rename"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </li>
    );
  }

  return (
    <li>
      <div
        className={cn(
          "group flex items-center gap-1 rounded-lg px-1 transition-colors",
          active
            ? "bg-white shadow-sm dark:bg-zinc-950"
            : "hover:bg-zinc-100 dark:hover:bg-zinc-800",
        )}
      >
        <button
          type="button"
          onClick={() => onSelect(conversation.id)}
          className="flex min-w-0 flex-1 flex-col items-start px-2 py-2 text-left"
        >
          <span
            className={cn(
              "w-full truncate text-sm",
              active
                ? "font-medium text-zinc-900 dark:text-zinc-50"
                : "text-zinc-700 dark:text-zinc-300",
            )}
          >
            {conversation.title}
          </span>
          <span className="text-xs text-zinc-400">
            {formatRelativeTime(conversation.updatedAt)}
          </span>
        </button>

        {confirmingDelete ? (
          <div className="flex items-center gap-0.5 pr-1">
            <button
              type="button"
              onClick={() => {
                onDelete(conversation.id);
                setConfirmingDelete(false);
              }}
              className="rounded p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40"
              aria-label="Confirm delete"
            >
              <Check className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setConfirmingDelete(false)}
              className="rounded p-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
              aria-label="Cancel delete"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-0.5 pr-1 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
            <button
              type="button"
              onClick={() => setEditing(true)}
              className="rounded p-1 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
              aria-label="Rename conversation"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              className="rounded p-1 text-zinc-400 hover:text-red-500"
              aria-label="Delete conversation"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>
    </li>
  );
}
