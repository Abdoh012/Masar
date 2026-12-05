// Server-side data fetching for the messaging feature.
// Uses serverFetch (default) and serverFetchWithEnvelope (for cursor metadata).

import { serverFetch, serverFetchWithEnvelope } from "@/services/api";
import { CONVERSATIONS_PAGE_LIMIT } from "@/features/messages/constants";
import type {
  ConversationListEnvelope,
  ConversationListItem,
  MessageCursorEnvelope,
  ViewerIdentity,
  Message,
} from "@/features/messages/types";
import {
  normalizeMessages,
  normalizeMessageCursorEnvelope,
} from "@/features/messages/lib/normalize";

/** Fetch the raw conversation list envelope for a given page (1-indexed). */
export async function fetchConversations(
  page = 1,
): Promise<ConversationListEnvelope> {
  const pageNum = Math.max(1, Math.floor(page));
  const offset = (pageNum - 1) * CONVERSATIONS_PAGE_LIMIT;

  const result = await serverFetch({
    url: `conversations?limit=${CONVERSATIONS_PAGE_LIMIT}&offset=${offset}`,
    method: "GET",
    cache: "no-store",
  });

  // serverFetch returns { success, data, ... } where data is the envelope's data field
  // The envelope is { items, pagination: { total, limit, offset } }
  if (!result.success || !result.data) {
    throw new Error(result.error || "Failed to fetch conversations");
  }

  return result.data as ConversationListEnvelope;
}

/** Fetch viewer identity from GET /auth/me. */
export async function fetchViewer(): Promise<ViewerIdentity> {
  const result = await serverFetch({
    url: "auth/me",
    method: "GET",
    cache: "no-store",
  });

  if (!result.success || !result.data) {
    // auth/* is exempted from serverFetch's Bearer-401 redirect, so a dead
    // session surfaces as a normal failure here. Let the caller's route
    // error boundary / middleware handle it; no manual redirect needed.
    throw new Error(result.error || "Failed to fetch viewer");
  }

  return result.data as ViewerIdentity;
}

/** Fetch messages for a conversation using envelope-preserving read for cursor metadata. */
export async function fetchMessages(
  conversationId: number,
  options?: {
    beforeId?: number;
    afterId?: number;
    order?: "asc" | "desc";
  },
): Promise<{
  messages: Message[];
  cursor: {
    hasMore: boolean;
    nextBeforeId: number | null;
    nextAfterId: number | null;
  };
  conversation: {
    id: number;
    company: { id: number; name: string; image: string | null };
  };
} | null> {
  const params = new URLSearchParams();

  if (options?.beforeId) params.set("before_id", String(options.beforeId));
  if (options?.afterId) params.set("after_id", String(options.afterId));
  if (options?.order) params.set("order", options.order);

  const result = await serverFetchWithEnvelope<{
    data: Array<{
      id: number;
      conversation_id: number;
      sender_user_id: number;
      sender_id: number;
      body: string;
      is_read: number;
      is_edited: number;
      is_own: boolean;
      read_at: string | null;
      created_at: string;
      updated_at: string | null;
    }>;
    conversation: {
      id: number;
      company: { id: number; name: string; image: string | null };
    };
    pagination: MessageCursorEnvelope;
  }>({
    url: `conversations/${conversationId}/messages?${params.toString()}`,
    method: "GET",
    cache: "no-store",
  });

  if (!result.success) {
    throw new Error(result.error || "Failed to fetch messages");
  }

  if (!result.envelope) {
    throw new Error("Failed to fetch messages: empty envelope");
  }

  const envelope = result.envelope;
  console.log(result);

  const messages = normalizeMessages(envelope.data);
  const cursor = normalizeMessageCursorEnvelope(envelope.pagination);

  return {
    messages,
    cursor,
    conversation: envelope.conversation,
  };
}

/** Fetch a single conversation by ID from GET /api/v1/conversations/{id}. */
export async function fetchConversationById(
  conversationId: number,
): Promise<ConversationListItem | null> {
  const result = await serverFetch({
    url: `conversations/${conversationId}`,
    method: "GET",
    cache: "no-store",
  });

  if (!result.success) {
    if (result.status === 403 || result.status === 404) {
      return null;
    }
    throw new Error(result.error || "Failed to fetch conversation");
  }

  return (result.data as ConversationListItem | undefined) ?? null;
}
