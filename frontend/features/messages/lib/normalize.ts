// Normalization layer: backend API responses to frontend domain types.
// Single source of truth for field mapping and snake_case to camelCase conversion.

import type {
  Conversation,
  ConversationSummary,
  ConversationListPage,
  Message,
  ConversationListItem,
  ConversationListEnvelope,
  MessageCursorEnvelope,
} from "@/features/messages/types";
import {
  deriveCounterpartName,
  deriveLastMessageIsOwn,
  type ViewerContext,
} from "@/features/messages/lib/view";

/** Normalize a ConversationListItem (from GET /conversations) to ConversationSummary. */
export function normalizeConversationSummary(
  item: ConversationListItem,
  viewer: ViewerContext,
): ConversationSummary {
  const lastMessage = item.last_message;
  const counterpartName = deriveCounterpartName(item, viewer.role);
  const lastMessageIsOwn = deriveLastMessageIsOwn(item, viewer.userId);
  return {
    id: item.id,
    counterpartName,
    trainingTitle: item.training_title,
    lastActivityAt: item.updated_at ?? item.created_at,
    lastMessagePreview: lastMessage
      ? (lastMessageIsOwn ? "You: " : `${counterpartName}: `) + lastMessage.body
      : null,
    lastMessageIsOwn,
    applicationStatus: item.application_status,
  };
}

/** Normalize a ConversationListItem to full Conversation type. */
export function normalizeConversation(
  item: ConversationListItem,
  viewerRole: "student" | "company",
): Conversation {
  return {
    id: item.id,
    applicationId: item.application_id,
    studentId: item.student_id,
    companyId: item.company_id,
    trainingTitle: item.training_title,
    studentName: item.student_name,
    companyName: item.company_name,
    applicationStatus:
      item.application_status as Conversation["applicationStatus"],
    trainingStartsAt: item.training?.starts_at ?? null,
    trainingEndsAt: item.training?.ends_at ?? null,
    createdAt: item.created_at,
    updatedAt: item.updated_at,
  };
}

/** Normalize the conversation list envelope into a page of viewer-aware summaries. */
export function normalizeConversationPage(
  envelope: ConversationListEnvelope,
  viewer: ViewerContext,
): ConversationListPage {
  const { items, pagination } = envelope;
  const totalPages = Math.ceil(pagination.total / pagination.limit);
  const currentPage = Math.floor(pagination.offset / pagination.limit) + 1;
  return {
    items: items.map((item) => normalizeConversationSummary(item, viewer)),
    pagination: {
      current_page: currentPage,
      total_pages: totalPages,
    },
  };
}

/** Normalize a raw backend message to frontend Message type. */
export function normalizeMessage(raw: {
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
}): Message {
  return {
    id: raw.id,
    conversationId: raw.conversation_id,
    senderUserId: raw.sender_user_id,
    body: raw.body,
    createdAt: raw.created_at,
    isEdited: raw.is_edited === 1,
    updatedAt: raw.updated_at,
    isOwn: Boolean(raw.is_own),
  };
}

/** Normalize array of raw messages to frontend Message[]. */
export function normalizeMessages(
  rawMessages: Array<{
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
  }>,
): Message[] {
  return rawMessages.map(normalizeMessage);
}

/** Normalize the message cursor envelope from top-level pagination. */
export function normalizeMessageCursorEnvelope(
  envelope: MessageCursorEnvelope,
): {
  limit: number;
  hasMore: boolean;
  nextBeforeId: number | null;
  nextAfterId: number | null;
} {
  return {
    limit: envelope.limit,
    hasMore: envelope.has_more,
    nextBeforeId: envelope.next_before_id,
    nextAfterId: envelope.next_after_id,
  };
}
