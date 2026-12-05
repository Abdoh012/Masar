// Conversation / Message domain types for the messaging feature.
// Single-surface feature (no role subfolders) - all types live here.
// Source of truth: data-model.md + contracts/messaging-api.md.

export type ApplicationStatus = "submitted" | "accepted" | "rejected" | "withdrawn";

export interface Conversation {
  id: number;
  applicationId: number;
  studentId: number;
  companyId: number;
  trainingTitle: string;
  studentName: string;      // conversation-list response only (company view)
  companyName: string;      // conversation-list response only (student view)
  applicationStatus: ApplicationStatus;
  trainingStartsAt: string | null;  // raw MySQL datetime
  trainingEndsAt: string | null;    // raw MySQL datetime
  createdAt: string;        // raw MySQL datetime
  updatedAt: string;        // raw MySQL datetime; last activity (advances on send)
}

export interface ConversationSummary {
  id: number;
  counterpartName: string;         // company name (student) or student name (company)
  trainingTitle: string;
  lastActivityAt: string;          // raw MySQL datetime (updated_at fallback created_at)
  lastMessagePreview: string | null;
  lastMessageIsOwn: boolean | null;
  applicationStatus: string;       // accepted / withdrawn
}

export interface Message {
  id: number;
  conversationId: number;
  senderUserId: number;
  body: string;
  createdAt: string;      // raw MySQL datetime, non-null
  isEdited: boolean;
  updatedAt: string | null;  // raw MySQL datetime, null until edited
  isOwn: boolean;         // from backend is_own
}

// Pagination shape used by the shared Pagination control (URL-driven ?page=)
export interface PaginationInfo {
  current_page: number;
  total_pages: number;
}

// Normalized conversation list page (domain type consumed by the list UI)
export interface ConversationListPage {
  items: ConversationSummary[];
  pagination: PaginationInfo;
}

// Backend list envelope (offset-based) normalized to PaginationInfo
export interface ConversationListEnvelope {
  items: ConversationListItem[];
  pagination: {
    total: number;
    limit: number;
    offset: number;
  };
}

export interface ConversationListItem {
  id: number;
  student_id: number;
  company_id: number;
  application_id: number;
  student_name: string;
  company_name: string;
  company_image: string | null;
  training_title: string;
  training: {
    title: string;
    starts_at: string | null;
    ends_at: string | null;
  } | null;
  application_status: string;
  last_message: {
    id: number;
    body: string;
    sender_user_id: number;
    created_at: string;
  } | null;
  unread_count: number;
  created_at: string;
  updated_at: string;
}

// Backend message cursor envelope (cursor-based, authoritative)
export interface MessageCursorEnvelope {
  limit: number;
  has_more: boolean;
  next_before_id: number | null;
  next_after_id: number | null;
}

// Viewer identity from GET /auth/me (id + role only; no display name)
export interface ViewerIdentity {
  id: number;
  email: string;
  role: string;
  status: string;
  email_verified_at: string | null;
  created_at: string;
  updated_at: string;
  last_login_at: string | null;
}

export interface ViewerContext {
  userId: number;
  role: "student" | "company"
}