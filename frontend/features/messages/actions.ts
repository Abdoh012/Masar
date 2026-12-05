// Server actions for the messaging feature.
// All actions use serverFetch and revalidatePath on success.

"use server";

import { revalidatePath } from "next/cache";
import {
  serverFetch,
  serverFetchWithEnvelope,
} from "@/services/api";
import {
  CONVERSATIONS_PAGE_LIMIT,
} from "@/features/messages/constants";
import { notFound } from "next/navigation";
import type { ActionState } from "@/types/server-action";
import type {
  ConversationListEnvelope,
  ConversationListItem,
} from "@/features/messages/types";

/** Send a message in a conversation. */
export async function sendMessage(
  prevState: ActionState<{ messageId: number }> | null,
  formData: FormData
): Promise<ActionState<{ messageId: number }>> {
  const conversationId = formData.get("conversation_id");
  const body = formData.get("body");

  if (!conversationId || !body) {
    return { success: false, error: "Missing required fields" };
  }

  const convId = Number(conversationId);
  const bodyStr = String(body).trim();

  if (!Number.isInteger(convId) || convId <= 0) {
    return { success: false, error: "Invalid conversation ID" };
  }
  if (!bodyStr) {
    return { success: false, error: "Message cannot be empty" };
  }
  if (bodyStr.length > 5000) {
    return { success: false, error: "Message exceeds 5,000 characters" };
  }

  const result = await serverFetch({
    url: `conversations/${convId}/messages`,
    method: "POST",
    body: { body: bodyStr },
    cache: "no-store",
  });

  if (!result.success) {
    return { success: false, error: result.error || "Failed to send message" };
  }

  // Revalidate both the thread and the conversation list
  revalidatePath("/messages");
  revalidatePath(`/messages/${convId}`);

  const messageId = result.data?.id;
  return { success: true, data: { messageId } };
}

/** Edit a message. */
export async function editMessage(
  prevState: ActionState<{ success: boolean }> | null,
  formData: FormData
): Promise<ActionState<{ success: boolean }>> {
  const conversationId = formData.get("conversation_id");
  const messageId = formData.get("message_id");
  const body = formData.get("body");

  if (!conversationId || !messageId || !body) {
    return { success: false, error: "Missing required fields" };
  }

  const convId = Number(conversationId);
  const msgId = Number(messageId);
  const bodyStr = String(body).trim();

  if (!Number.isInteger(convId) || convId <= 0) {
    return { success: false, error: "Invalid conversation ID" };
  }
  if (!Number.isInteger(msgId) || msgId <= 0) {
    return { success: false, error: "Invalid message ID" };
  }
  if (!bodyStr) {
    return { success: false, error: "Message cannot be empty" };
  }
  if (bodyStr.length > 5000) {
    return { success: false, error: "Message exceeds 5,000 characters" };
  }  

  const result = await serverFetch({
    url: `conversations/${convId}/messages/${msgId}`,
    method: "PATCH",
    body: { body: bodyStr },
    cache: "no-store",
  });

  if (!result.success) {
    return { success: false, error: result.error || "Failed to edit message" };
  }

  revalidatePath("/messages");
  revalidatePath(`/messages/${convId}`);
  return { success: true, data: { success: true } };
}

/** Delete a message. */
export async function deleteMessage(
  prevState: ActionState<{ success: boolean }> | null,
  formData: FormData
): Promise<ActionState<{ success: boolean }>> {
  const conversationId = formData.get("conversation_id");
  const messageId = formData.get("message_id");

  if (!conversationId || !messageId) {
    return { success: false, error: "Missing required fields" };
  }

  const convId = Number(conversationId);
  const msgId = Number(messageId);

  if (!Number.isInteger(convId) || convId <= 0) {
    return { success: false, error: "Invalid conversation ID" };
  }
  if (!Number.isInteger(msgId) || msgId <= 0) {
    return { success: false, error: "Invalid message ID" };
  }

  const result = await serverFetch({
    url: `conversations/${convId}/messages/${msgId}`,
    method: "DELETE",
    cache: "no-store",
  });

  if (!result.success) {
    return { success: false, error: result.error || "Failed to delete message" };
  }

  revalidatePath("/messages");
  revalidatePath(`/messages/${convId}`);
  return { success: true, data: { success: true } };
}

/** Fetch message window using before_id cursor (for LoadEarlierMessages). */
export async function fetchMessageWindow(
  conversationId: number,
  beforeId: number,
): Promise<{
  success: boolean;
  messages?: Array<{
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
  cursor?: {
    limit: number;
    has_more: boolean;
    next_before_id: number | null;
    next_after_id: number | null;
  };
  error?: string;
}> {
  if (!Number.isInteger(conversationId) || conversationId <= 0) {
    return { success: false, error: "Invalid conversation ID" };
  }
  if (!Number.isInteger(beforeId) || beforeId <= 0) {
    return { success: false, error: "Invalid before_id" };
  }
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
    pagination: {
      limit: number;
      has_more: boolean;
      next_before_id: number | null;
      next_after_id: number | null;
    };
  }>({
    url: `conversations/${conversationId}/messages?before_id=${beforeId}&order=desc`,
    method: "GET",
    cache: "no-store",
  });

  if (!result.success) {
    const status = (result as any).status;
    if (status === 403 || status === 404) {
      notFound();
    }
    return { success: false, error: result.error || "Failed to fetch message window" };
  }

  return {
    success: true,
    messages: result.envelope.data,
    cursor: result.envelope.pagination,
  };
}

/** Refresh a page of the conversation list (client "load older" read). */
export async function refreshConversationList(
  page: number,
): Promise<{
  success: boolean;
  items?: ConversationListItem[];
  pagination?: { total: number; limit: number; offset: number };
  error?: string;
}> {
  const pageNum = Math.max(1, Math.floor(page));
  const offset = (pageNum - 1) * CONVERSATIONS_PAGE_LIMIT;

  // Reuse the shared raw read so the URL-clamping logic lives in one place.
  const result = await serverFetch({
    url: `conversations?limit=${CONVERSATIONS_PAGE_LIMIT}&offset=${offset}`,
    method: "GET",
    cache: "no-store",
  });

  if (!result.success || !result.data) {
    return { success: false, error: result.error || "Failed to refresh conversation list" };
  }

  const envelope = result.data as ConversationListEnvelope;
  return {
    success: true,
    items: envelope.items,
    pagination: envelope.pagination,
  };
}