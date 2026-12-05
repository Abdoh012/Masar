"use client";

import {
  useState,
  useCallback,
  useRef,
  useEffect,
  useLayoutEffect,
} from "react";
import type {
  ConversationSummary,
  Message,
  ViewerContext,
} from "@/features/messages/types";
import { ConversationHeader } from "./ConversationHeader";
import { MessageList } from "./MessageList";
import { ThreadEmptyState } from "./ThreadEmptyState";
import { LoadEarlierMessages } from "./LoadEarlierMessages";
import { MessageComposer } from "./MessageComposer";
import { ComposerNotice } from "./ComposerNotice";
import { THREAD_PIN_THRESHOLD_PX } from "./constants";

interface ConversationContainerProps {
  conversation: ConversationSummary;
  trainingEndsAt: string | null;
  viewer: ViewerContext;
  initialMessages: Message[];
  initialCursor: {
    hasMore: boolean;
    nextBeforeId: number | null;
    nextAfterId: number | null;
  };
  company: { id: number; name: string; image: string | null };
}

interface CursorState {
  hasMore: boolean;
  nextBeforeId: number | null;
  nextAfterId: number | null;
}

export function ConversationContainer({
  conversation,
  trainingEndsAt,
  viewer,
  initialMessages,
  initialCursor,
  company,
}: ConversationContainerProps) {
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [cursor, setCursor] = useState<CursorState>(initialCursor);

  useEffect(() => {
    setMessages(initialMessages);
    setCursor(initialCursor);
  }, [initialMessages, initialCursor]);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const isPinnedToBottomRef = useRef(true);
  const pendingScrollAdjustRef = useRef<{
    scrollHeight: number;
    scrollTop: number;
  } | null>(null);
  const lastMessageId = messages[messages.length - 1]?.id;

  // Jump to the newest message
  const attachScrollNode = useCallback((node: HTMLDivElement | null) => {
    scrollRef.current = node;
    if (node) node.scrollTop = node.scrollHeight;
  }, []);

  // Track whether the reader is at the bottom; only then follow new arrivals.
  const handleScroll = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    isPinnedToBottomRef.current =
      el.scrollHeight - el.scrollTop - el.clientHeight <
      THREAD_PIN_THRESHOLD_PX;
  }, []);

  // Preserve viewport position when older messages are prepended above
  useLayoutEffect(() => {
    const pending = pendingScrollAdjustRef.current;
    const el = scrollRef.current;
    if (!pending || !el) return;
    pendingScrollAdjustRef.current = null;
    el.scrollTop = pending.scrollTop + (el.scrollHeight - pending.scrollHeight);
  }, [messages]);

  // Follow new arrivals by moving cursor to the last message
  useEffect(() => {
    const el = scrollRef.current;
    if (!el || lastMessageId === undefined) return;
    if (!isPinnedToBottomRef.current) return;
    el.scrollTop = el.scrollHeight;
  }, [lastMessageId]);

  const counterpartName = company.name;

  // Handle loading earlier messages - update messages and cursor (receives data from LoadEarlierMessages)
  const handleLoadEarlier = useCallback(
    (data: { messages: Message[]; cursor: CursorState }) => {
      const el = scrollRef.current;
      if (el) {
        pendingScrollAdjustRef.current = {
          scrollHeight: el.scrollHeight,
          scrollTop: el.scrollTop,
        };
      }

      setMessages((prev) => [...data.messages, ...prev]);
      setCursor(data.cursor);
    },
    [],
  );

  return (
    <div className="flex h-full min-h-0 flex-col bg-card">
      <ConversationHeader
        summary={conversation}
        trainingEndsAt={trainingEndsAt}
      />

      <div
        ref={attachScrollNode}
        onScroll={handleScroll}
        className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-background"
      >
        {messages.length > 0 ? (
          <div className="mt-auto flex w-full flex-col">
            <LoadEarlierMessages
              conversationId={conversation.id}
              hasMore={cursor.hasMore}
              nextBeforeId={cursor.nextBeforeId}
              onLoad={handleLoadEarlier}
            />
            <MessageList
              messages={messages}
              counterpartName={counterpartName}
              applicationStatus={conversation.applicationStatus}
              conversationId={conversation.id}
            />
          </div>
        ) : (
          <ThreadEmptyState viewerRole={viewer.role} />
        )}
      </div>

      {conversation.applicationStatus === "withdrawn" ? (
        <ComposerNotice />
      ) : (
        <MessageComposer conversationId={conversation.id} />
      )}
    </div>
  );
}
