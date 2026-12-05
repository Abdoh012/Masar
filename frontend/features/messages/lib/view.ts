// View-derived helpers: counterpartName, lastMessageIsOwn.
// These depend on the server-resolved viewer (role + numeric user id from GET /auth/me),
// never from a client-supplied viewerRole.

import type { ConversationListItem } from "@/features/messages/types";

export type ViewerRole = "student" | "company";

export interface ViewerContext {
  userId: number;
  role: ViewerRole;
}

/** Derive counterpart name for a conversation list item. */
export function deriveCounterpartName(
  item: ConversationListItem,
  viewerRole: ViewerRole
): string {
  return viewerRole === "student" ? item.company_name : item.student_name;
}

/** Derive lastMessageIsOwn for a conversation list item. */
export function deriveLastMessageIsOwn(
  item: ConversationListItem,
  viewerUserId: number
): boolean | null {
  const lastMessage = item.last_message;
  if (!lastMessage) return null;
  return lastMessage.sender_user_id === viewerUserId;
}

/** Build ViewerContext from the auth/me response. */
export function buildViewerContext(authMe: {
  id: number;
  role: string;
}): ViewerContext {
  const role = authMe.role === "company" ? "company" : "student";
  return {
    userId: authMe.id,
    role,
  };
}