"use client";

import { useMemo, useState } from "react";
import { useParams } from "next/navigation";

import type {
  ConversationListPage,
  ConversationSummary,
  PaginationInfo,
} from "@/features/messages/types";
import type { ViewerContext } from "@/features/messages/lib/view";
import { ConversationListHeader } from "./ConversationListHeader";
import { ConversationRow } from "./ConversationRow";
import { LoadOlderConversations } from "./LoadOlderConversations";
import { LIST_NAV_LABEL } from "./constants";

interface ConversationListPaneProps {
  conversations: ConversationSummary[];
  pagination: PaginationInfo;
  viewer: ViewerContext;
}

export function ConversationListPane({
  conversations,
  pagination,
  viewer,
}: ConversationListPaneProps) {
  const params = useParams<{ id?: string }>();
  const selectedId = params.id ? Number(params.id) : null;

  const [olderConversations, setOlderConversations] = useState<
    ConversationSummary[]
  >([]);
  const [nextPage, setNextPage] = useState(2);
  const [hasMore, setHasMore] = useState(
    pagination.current_page < pagination.total_pages,
  );

  const rows = useMemo(() => {
    const seenIds = new Set<number>();
    return [...conversations, ...olderConversations].filter((summary) => {
      if (seenIds.has(summary.id)) return false;
      seenIds.add(summary.id);
      return true;
    });
  }, [conversations, olderConversations]);

  const handleLoad = (page: ConversationListPage) => {
    setOlderConversations((current) => [...current, ...page.items]);
    setNextPage(page.pagination.current_page + 1);
    setHasMore(page.pagination.current_page < page.pagination.total_pages);
  };

  return (
    <nav
      aria-label={LIST_NAV_LABEL}
      className="flex h-full min-h-0 w-full flex-col"
    >
      <ConversationListHeader />

      <div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto p-2">
        {rows.map((summary) => (
          <ConversationRow
            key={summary.id}
            summary={summary}
            isSelected={summary.id === selectedId}
          />
        ))}
      </div>

      {hasMore && (
        <div className="border-t border-border p-2">
          <LoadOlderConversations
            nextPage={nextPage}
            viewer={viewer}
            onLoad={handleLoad}
          />
        </div>
      )}
    </nav>
  );
}
