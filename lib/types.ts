import { z } from "zod";
import { SCHEMA_VERSION } from "./constants";

/**
 * Zod schemas are the single source of truth for the persisted shape. They give
 * us both static types (via z.infer) and runtime validation when we read
 * untrusted data back out of localStorage.
 */

export const messageRoleSchema = z.enum(["user", "assistant", "system"]);
export type MessageRole = z.infer<typeof messageRoleSchema>;

export const storedMessageSchema = z.object({
  id: z.string(),
  role: messageRoleSchema,
  content: z.string(),
  createdAt: z.number().optional(),
});
export type StoredMessage = z.infer<typeof storedMessageSchema>;

export const conversationSchema = z.object({
  id: z.string(),
  title: z.string(),
  model: z.string(),
  systemPrompt: z.string(),
  messages: z.array(storedMessageSchema),
  createdAt: z.number(),
  updatedAt: z.number(),
});
export type Conversation = z.infer<typeof conversationSchema>;

export const conversationStoreSchema = z.object({
  version: z.literal(SCHEMA_VERSION),
  conversations: z.array(conversationSchema),
});
export type ConversationStore = z.infer<typeof conversationStoreSchema>;

/** Body accepted by POST /api/chat. Validated on the server before use. */
export const chatRequestSchema = z.object({
  messages: z.array(
    z.object({
      role: z.string(),
      content: z.string(),
    }),
  ),
  model: z.string().optional(),
  systemPrompt: z.string().optional(),
});
export type ChatRequest = z.infer<typeof chatRequestSchema>;
