// Copy and constants for the conversation-list section (structure rules §14).

import { formatRelativeActivity } from "@/shared/lib/dates";
import type { ConversationSummary } from "@/features/messages/types";

/** Preview truncation length for the last message snippet. */
export const PREVIEW_MAX_LENGTH = 120;

/** Placeholder rows rendered while the list resolves. */
export const LIST_SKELETON_ROW_COUNT = 6;

/** Pane header copy. */
export const LIST_HEADER_COPY = {
  title: "Messages",
  description: "Conversations about trainings and applications.",
} as const;

/** Accessible name for the conversation-list nav landmark. */
export const LIST_NAV_LABEL = "Conversations";

/** Preview fallback when a conversation has no messages yet. */
export const NO_MESSAGES_PREVIEW = "No messages yet";

/** Accessible label for a conversation row (keeps the pair of facts). */
export function buildConversationRowLabel(
  summary: ConversationSummary,
): string {
  return `Conversation with ${summary.counterpartName} about ${summary.trainingTitle}`;
}

/**
 * Relative last-activity stamp for the row's top-right corner:
 * time today, "Yesterday", weekday within a week, then the date.
 */
export function formatLastActivity(mysqlDateTime: string): string {
  return formatRelativeActivity(mysqlDateTime);
}

/** Build the preview line: "You: ..." or "{counterpart}: ..." or the fallback. */
export function buildPreviewLine(summary: ConversationSummary): string {
  if (!summary.lastMessagePreview) {
    return NO_MESSAGES_PREVIEW;
  }
  // lastMessagePreview already includes "You: " or "{counterpart}: " prefix
  if (summary.lastMessagePreview.length > PREVIEW_MAX_LENGTH) {
    return summary.lastMessagePreview.slice(0, PREVIEW_MAX_LENGTH - 1) + "…";
  }
  return summary.lastMessagePreview;
}

/** Copy for the "load older conversations" control at the pane footer. */
export const LOAD_OLDER_COPY = {
  label: "Load older conversations",
  loadingLabel: "Loading…",
  errorFallback: "Couldn't load older conversations.",
} as const;

/** Empty state copy for student role. */
export const EMPTY_STATE_COPY = {
  title: "No conversations yet",
  description:
    "Conversations appear here when a company accepts one of your applications.",
  ctaLabel: "Browse trainings",
  ctaHref: "/listings",
} as const;

/** Empty state copy for company role (deferred, kept for future). */
export const EMPTY_STATE_COPY_COMPANY = {
  title: "No conversations yet",
  description:
    "Conversations appear here when you accept a student's application.",
  ctaLabel: "Manage listings",
  ctaHref: "/company/listings",
} as const;
