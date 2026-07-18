"use client";

import { useCallback, useEffect, useState } from "react";
import { Chat } from "./chat";
import { Sidebar } from "./sidebar";
import { useConversations } from "@/lib/hooks/use-conversations";
import { DEFAULT_SYSTEM_PROMPT } from "@/lib/constants";
import { DEFAULT_MODEL } from "@/lib/models";

/**
 * Top-level client component. Owns the conversation store (via useConversations)
 * plus the current model and system prompt, and wires the sidebar and chat
 * together. Kept deliberately thin: state lives here, rendering lives below.
 */
export function AppShell() {
  const convo = useConversations();
  const [model, setModel] = useState(DEFAULT_MODEL);
  const [systemPrompt, setSystemPrompt] = useState(DEFAULT_SYSTEM_PROMPT);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // When the active conversation changes, adopt its model + system prompt (or
  // reset to defaults for a brand-new chat).
  useEffect(() => {
    const conversation = convo.getConversation(convo.activeId);
    if (conversation) {
      setModel(conversation.model);
      setSystemPrompt(conversation.systemPrompt);
    } else {
      setModel(DEFAULT_MODEL);
      setSystemPrompt(DEFAULT_SYSTEM_PROMPT);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [convo.activeId]);

  const handleModelChange = useCallback(
    (next: string) => {
      setModel(next);
      if (convo.activeId) convo.updateSettings(convo.activeId, { model: next });
    },
    [convo],
  );

  const handleSystemPromptChange = useCallback(
    (next: string) => {
      setSystemPrompt(next);
      if (convo.activeId) convo.updateSettings(convo.activeId, { systemPrompt: next });
    },
    [convo],
  );

  const selectConversation = useCallback(
    (id: string) => {
      convo.selectConversation(id);
      setSidebarOpen(false);
    },
    [convo],
  );

  const newChat = useCallback(() => {
    convo.newChat();
    setSidebarOpen(false);
  }, [convo]);

  return (
    <div className="flex h-dvh overflow-hidden">
      <Sidebar
        conversations={convo.conversations}
        activeId={convo.activeId}
        hydrated={convo.hydrated}
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onNewChat={newChat}
        onSelect={selectConversation}
        onRename={convo.renameConversation}
        onDelete={convo.deleteConversation}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        {convo.quotaExceeded ? (
          <div className="bg-amber-50 px-4 py-2 text-center text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-300">
            Local storage is full. Delete a few old conversations to keep saving new ones.
          </div>
        ) : null}
        <Chat
          activeId={convo.activeId}
          getConversation={convo.getConversation}
          model={model}
          systemPrompt={systemPrompt}
          onModelChange={handleModelChange}
          onSystemPromptChange={handleSystemPromptChange}
          onUpdateMessages={convo.updateMessages}
          onCreateFromMessages={convo.createFromMessages}
          onToggleSidebar={() => setSidebarOpen((o) => !o)}
        />
      </div>
    </div>
  );
}
