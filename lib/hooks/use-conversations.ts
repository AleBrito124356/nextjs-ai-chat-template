"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { emptyStore, loadStore, saveStore } from "@/lib/storage";
import type { Conversation, ConversationStore, StoredMessage } from "@/lib/types";
import { deriveTitle, uid } from "@/lib/utils";

/**
 * Owns the list of conversations and which one is active. Conversations live in
 * localStorage; this hook loads them once after hydration and writes back on
 * every change.
 *
 * Hydration note: we initialise with an empty store (so server and first client
 * render agree), then load the real data in an effect. Consumers should gate
 * list rendering on `hydrated` to avoid a flash of "no conversations".
 */
export interface UseConversations {
  hydrated: boolean;
  quotaExceeded: boolean;
  conversations: Conversation[];
  activeId: string | null;
  getConversation: (id: string | null) => Conversation | undefined;
  createFromMessages: (
    messages: StoredMessage[],
    model: string,
    systemPrompt: string,
  ) => string;
  updateMessages: (id: string, messages: StoredMessage[]) => void;
  updateSettings: (
    id: string,
    patch: Partial<Pick<Conversation, "model" | "systemPrompt" | "title">>,
  ) => void;
  renameConversation: (id: string, title: string) => void;
  deleteConversation: (id: string) => void;
  newChat: () => void;
  selectConversation: (id: string) => void;
}

export function useConversations(): UseConversations {
  const [store, setStore] = useState<ConversationStore>(() => emptyStore());
  const [activeId, setActiveId] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  // Keep a ref to the latest store so stable callbacks can read it without
  // listing `store` as a dependency (which would break their identity).
  const storeRef = useRef(store);
  storeRef.current = store;

  // Load persisted conversations once, on the client.
  useEffect(() => {
    const loaded = loadStore();
    setStore(loaded);
    setHydrated(true);
    if (loaded.conversations.length > 0) {
      setActiveId(loaded.conversations[0].id);
    }
  }, []);

  // Persist on every change once hydrated.
  useEffect(() => {
    if (!hydrated) return;
    const result = saveStore(store);
    setQuotaExceeded(result.ok === false && result.reason === "quota");
  }, [store, hydrated]);

  const getConversation = useCallback((id: string | null) => {
    if (!id) return undefined;
    return storeRef.current.conversations.find((c) => c.id === id);
  }, []);

  const createFromMessages = useCallback(
    (messages: StoredMessage[], model: string, systemPrompt: string) => {
      const firstUser = messages.find((m) => m.role === "user");
      const now = Date.now();
      const conversation: Conversation = {
        id: uid(),
        title: deriveTitle(firstUser?.content ?? "New conversation"),
        model,
        systemPrompt,
        messages,
        createdAt: now,
        updatedAt: now,
      };
      setStore((s) => ({
        ...s,
        conversations: [conversation, ...s.conversations],
      }));
      setActiveId(conversation.id);
      return conversation.id;
    },
    [],
  );

  const updateMessages = useCallback(
    (id: string, messages: StoredMessage[]) => {
      setStore((s) => ({
        ...s,
        conversations: s.conversations.map((c) =>
          c.id === id ? { ...c, messages, updatedAt: Date.now() } : c,
        ),
      }));
    },
    [],
  );

  const updateSettings = useCallback<UseConversations["updateSettings"]>(
    (id, patch) => {
      setStore((s) => ({
        ...s,
        conversations: s.conversations.map((c) =>
          c.id === id ? { ...c, ...patch, updatedAt: Date.now() } : c,
        ),
      }));
    },
    [],
  );

  const renameConversation = useCallback(
    (id: string, title: string) => {
      updateSettings(id, { title: title.trim() || "Untitled" });
    },
    [updateSettings],
  );

  const deleteConversation = useCallback((id: string) => {
    setStore((s) => ({
      ...s,
      conversations: s.conversations.filter((c) => c.id !== id),
    }));
    setActiveId((current) => (current === id ? null : current));
  }, []);

  const newChat = useCallback(() => setActiveId(null), []);
  const selectConversation = useCallback((id: string) => setActiveId(id), []);

  return {
    hydrated,
    quotaExceeded,
    conversations: store.conversations,
    activeId,
    getConversation,
    createFromMessages,
    updateMessages,
    updateSettings,
    renameConversation,
    deleteConversation,
    newChat,
    selectConversation,
  };
}
