import { notFound } from "next/navigation";
import {
  fetchViewer,
  fetchMessages,
  fetchConversationById,
} from "@/features/messages/api";
import { normalizeConversationSummary } from "@/features/messages/lib/normalize";
import { buildViewerContext } from "@/features/messages/lib/view";
import { ConversationContainer } from "../conversation/ConversationContainer";

interface MessagesContainerProps {
  conversationId: number;
}

export async function MessagesContainer({
  conversationId,
}: MessagesContainerProps) {
  const viewer = await fetchViewer();
  const viewerContext = buildViewerContext(viewer);  

  const foundItem = await fetchConversationById(conversationId);
  
  if (!foundItem) {
    notFound();
  }

  const selectedConversation = normalizeConversationSummary(
    foundItem,
    viewerContext,
  );

  const trainingEndsAt = foundItem.training?.ends_at ?? null;

  const threadData = await fetchMessages(conversationId, {
    order: "asc", // oldest-first for initial load
  });
  if (!threadData) {
    notFound();
  }

  const initialMessages = threadData.messages;

  const initialCursor = threadData.cursor;
  const companyInfo = threadData.conversation.company;
  // console.log(initialCursor);
  

  return (
    <ConversationContainer
      key={selectedConversation.id}
      conversation={selectedConversation}
      trainingEndsAt={trainingEndsAt}
      viewer={viewerContext}
      initialMessages={initialMessages}
      initialCursor={initialCursor}
      company={companyInfo}
    />
  );
}
