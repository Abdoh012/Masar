"use client";

import { useTransition } from "react";
import { ChevronUp, Loader2 } from "lucide-react";

import { cn } from "@/shared/lib/utils";
import { showError } from "@/shared/lib/notifications";
import { Button } from "@/shared/components/ui/button";
import { fetchMessageWindow } from "@/features/messages/actions";
import {
  normalizeMessages,
  normalizeMessageCursorEnvelope,
} from "@/features/messages/lib/normalize";
import { LOAD_EARLIER_COPY } from "./constants";
import type { Message } from "@/features/messages/types";

interface LoadEarlierCursor {
  hasMore: boolean;
  nextBeforeId: number | null;
  nextAfterId: number | null;
}

interface LoadEarlierMessagesProps {
  conversationId: number;
  hasMore: boolean;
  nextBeforeId: number | null;
  onLoad: (data: { messages: Message[]; cursor: LoadEarlierCursor }) => void;
  className?: string;
}

export function LoadEarlierMessages({
  conversationId,
  hasMore,
  nextBeforeId,
  onLoad,
  className,
}: LoadEarlierMessagesProps) {
  const [isLoading, startTransition] = useTransition();

  const handleLoad = () => {
    if (!hasMore || !nextBeforeId || isLoading) return;

    startTransition(async () => {
      const result = await fetchMessageWindow(conversationId, nextBeforeId);

      if (!result.success || !Array.isArray(result.messages)) {
        showError(result.error || LOAD_EARLIER_COPY.errorFallback);
        return;
      }

      const messages = normalizeMessages([...result.messages].reverse());
      const cursor: LoadEarlierCursor = result.cursor
        ? normalizeMessageCursorEnvelope(result.cursor)
        : { hasMore: false, nextBeforeId: null, nextAfterId: null };

      onLoad({ messages, cursor });
    });
  };

  if (!hasMore) return null;

  return (
    <div className={cn("flex shrink-0 flex-col items-center py-2", className)}>
      <Button
        variant="ghost"
        size="sm"
        onClick={handleLoad}
        disabled={isLoading}
        aria-label={LOAD_EARLIER_COPY.ariaLabel}
        className="gap-1.5 text-xs font-medium text-muted-foreground"
      >
        {isLoading ? (
          <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
        ) : (
          <ChevronUp className="size-3.5" aria-hidden="true" />
        )}
        <span>
          {isLoading ? LOAD_EARLIER_COPY.loadingLabel : LOAD_EARLIER_COPY.label}
        </span>
      </Button>
    </div>
  );
}
