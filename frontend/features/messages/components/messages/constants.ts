// Copy and constants for the messages section (structure rules §14).

export const NO_SELECTION_COPY = {
  title: "Select a conversation",
  description: "Conversations stay open after a training ends.",
} as const;

/** Accessible names for the two workspace panes (aria-label only). */
export const PANE_LABELS = {
  conversations: "Conversations",
  thread: "Conversation thread",
} as const;
