import { MessageItem } from "./MessageItem";
import type { Message } from "@/features/messages/types";

interface MessageListProps {
  messages: Message[];
  counterpartName: string;
  applicationStatus: string;
  conversationId: number;
}

export function MessageList({
  messages,
  counterpartName,
  applicationStatus,
  conversationId,
}: MessageListProps) {
  return (
    <div role="log" className="mx-auto w-full max-w-3xl px-4 py-5">
      {messages.map((message) => (
        <MessageItem
          key={message.id}
          message={message}
          counterpartName={counterpartName}
          applicationStatus={applicationStatus}
          conversationId={conversationId}
        />
      ))}
    </div>
  );
}
