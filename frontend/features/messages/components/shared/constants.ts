// Sizing config for the messaging avatars shared by the list and thread panes
// (structure rules §14). One entry per pane context.

export const AVATAR_SIZE_CLASSES = {
  /** Incoming message rows. */
  sm: "size-8 text-[11px]",
  /** Conversation list rows. */
  md: "size-10 text-xs",
  /** Thread header. */
  lg: "size-11 text-sm",
} as const;
