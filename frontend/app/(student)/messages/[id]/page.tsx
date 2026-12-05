import { MessagesContainer } from "@/features/messages";

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function ThreadPage({ params }: PageProps) {
  const { id } = await params;
  const conversationId = Number(id);

  return <MessagesContainer conversationId={conversationId} />;
}
