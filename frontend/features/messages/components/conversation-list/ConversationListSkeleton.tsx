import { Skeleton } from "@/shared/components/ui/skeleton";
import { ConversationListHeader } from "./ConversationListHeader";
import { LIST_NAV_LABEL, LIST_SKELETON_ROW_COUNT } from "./constants";

/**
 * ConversationListSkeleton - Section-shaped skeleton for <Suspense> fallback.
 * Mirrors the pane header and the row anatomy (avatar + name/time + preview +
 * training line) so the swap doesn't shift layout.
 */
export function ConversationListSkeleton() {
  return (
    <nav aria-label={LIST_NAV_LABEL} className="flex h-full min-h-0 w-full flex-col">
      <ConversationListHeader />

      <div
        className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto p-2"
        role="status"
        aria-live="polite"
      >
        {Array.from({ length: LIST_SKELETON_ROW_COUNT }).map((_, index) => (
          <div key={index} className="flex items-start gap-3 rounded-xl px-3 py-3">
            <Skeleton className="size-10 shrink-0 rounded-full" />
            <div className="min-w-0 flex-1">
              <div className="flex items-baseline justify-between gap-2">
                <Skeleton className="h-4 w-[55%] rounded" />
                <Skeleton className="h-3 w-10 rounded" />
              </div>
              <Skeleton className="mt-2 h-3.5 w-full rounded" />
              <Skeleton className="mt-2 h-3 w-[45%] rounded" />
            </div>
          </div>
        ))}
      </div>
    </nav>
  );
}
