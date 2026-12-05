// Copy and layout constants for the conversation thread section (structure rules §14).

/** Default page size for initial message history load. */
export const MESSAGES_INITIAL_LIMIT = 20;

/** Maximum lines for auto-growing textarea. */
export const TEXTAREA_MAX_LINES = 6;

/** Distance from the bottom within which the thread counts as "at the bottom" (px). */
export const THREAD_PIN_THRESHOLD_PX = 80;

/** Header copy. */
export const HEADER_COPY = {
  backLabel: "Messages",
  acceptedApplicationLabel: "Accepted application",
  trainingEndedPrefix: "Training ended",
  trainingEndedSuffix: "· This conversation stays open.",
} as const;

/** Empty thread copy (role-aware). */
export const THREAD_EMPTY_COPY = {
  student: {
    title: "No messages yet",
    description:
      "Start the conversation — your message will be delivered to the company.",
  },
  company: {
    title: "No messages yet",
    description:
      "Waiting for the student to reach out. They'll see this conversation once you send a message.",
  },
} as const;

/** Composer copy. */
export const COMPOSER_COPY = {
  fieldLabel: "Message",
  fieldAriaLabel: "Message body",
  placeholder: "Type your message…",
  sendLabel: "Send",
  sendingLabel: "Sending…",
} as const;

/** Load earlier copy. */
export const LOAD_EARLIER_COPY = {
  label: "Load earlier messages",
  loadingLabel: "Loading…",
  ariaLabel: "Load earlier messages in this conversation",
  errorFallback: "Failed to load earlier messages",
} as const;

/** Message stream semantics. */
export const MESSAGE_LIST_COPY = {
  logLabel: "Conversation history",
} as const;

/** Day divider accessible label. */
export function buildDayDividerLabel(dayLabel: string): string {
  return `Messages from ${dayLabel}`;
}

/** Skeleton configuration. */
export const CONVERSATION_SKELETON = {
  messageCount: 4, // 3-5 alternating blocks
  headerLines: 2,
} as const;

/** Composer notice copy for withdrawn applications. */
export const COMPOSER_NOTICE_COPY = {
  text: "This conversation is read-only because the application has been withdrawn.",
} as const;

/** Message actions (More trigger + Edit/Delete dropdown). */
export const MESSAGE_ACTIONS_COPY = {
  moreLabel: "More actions",
  editLabel: "Edit",
  deleteLabel: "Delete",
  editAriaLabel: "Edit this message",
  deleteAriaLabel: "Delete this message",
} as const;

/** Per-message labels rendered around the bubble. */
export const MESSAGE_ITEM_COPY = {
  ownSenderLabel: "You",
  editedLabel: "Edited",
  editedAtPrefix: "at",
  sentAtPrefix: "Sent at",
} as const;

/** Edit message field copy. */
export const EDIT_MESSAGE_COPY = {
  saveLabel: "Save",
  cancelLabel: "Cancel",
  savingLabel: "Saving…",
  placeholder: "Edit your message…",
  fieldAriaLabel: "Edit message",
  unchangedError: "You must make a change to save.",
  counterAriaLabel: "Characters remaining",
} as const;

/** Delete message dialog copy. */
export const DELETE_MESSAGE_COPY = {
  title: "Delete this message?",
  description: "This action cannot be undone. The message will be removed for both participants.",
  confirmLabel: "Delete",
  confirmPendingLabel: "Deleting…",
  cancelLabel: "Cancel",
} as const;

/** Format training ended date for display (MySQL datetime → localized). */
export function formatTrainingEndedDate(mysqlDateTime: string | null): string {
  if (!mysqlDateTime) return "";
  const date = new Date(mysqlDateTime.replace(" ", "T"));
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "Africa/Cairo",
  });
}

/** Check if training has ended (MySQL datetime is non-null past date). */
export function hasTrainingEnded(mysqlDateTime: string | null): boolean {
  if (!mysqlDateTime) return false;
  const date = new Date(mysqlDateTime.replace(" ", "T"));
  if (Number.isNaN(date.getTime())) return false;
  const now = new Date();
  return date < now;
}