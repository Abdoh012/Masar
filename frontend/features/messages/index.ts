// Public surface for the "chat" feature.
// In-app thread. Accepting an application does not create a conversation:
// conversation creation is owned by the deferred Company Role acceptance
// integration (POST /api/v1/conversations), and Student Role reads never
// create a conversation.
//
// Only export what other parts of the app (routes, other features via
// shared/) are meant to consume. Nothing outside this feature should ever
// import from a deeper path than this file (R8). Features never import
// from each other directly â€” promote to top-level shared/ on second use (R7).

// Server frame
export { MessagesShell } from "./components/messages/MessagesShell";
// Client leaf: two-pane toggle
export { MessagesColumns } from "./components/messages/MessagesColumns";
// Server leaf: unselected state
export { NoSelectionPane } from "./components/messages/NoSelectionPane";
// Server orchestrator: conversation list section
export { ConversationListContainer } from "./components/conversation-list/ConversationListContainer";
// Server orchestrator: messages section (thread route)
export { MessagesContainer } from "./components/messages/MessagesContainer";
// Server orchestrator: conversation thread section
export { ConversationContainer } from "./components/conversation/ConversationContainer";
// Constants
export { NO_SELECTION_COPY } from "./components/messages/constants";
// Skeletons
export { ConversationListSkeleton } from "./components/conversation-list/ConversationListSkeleton";
export { ConversationSkeleton } from "./components/conversation/ConversationSkeleton";

