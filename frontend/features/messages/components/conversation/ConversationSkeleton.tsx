import { Skeleton } from "@/shared/components/ui/skeleton";
import { CONVERSATION_SKELETON } from "./constants";

/**
 * ConversationSkeleton - Section-shaped skeleton for the thread <Suspense> fallback (FR-030).
 * Mirrors the real anatomy: header (avatar + two lines + chip), a centered
 * message stream of alternating bubbled blocks with avatar circles, and the
 * composer pill. Server component, no interactivity.
 */
export function ConversationSkeleton() {
  const { messageCount, headerLines } = CONVERSATION_SKELETON;

  return (
    <div className="flex h-full min-h-0 flex-col bg-card">
      {/* Header skeleton */}
      <div className="shrink-0 border-b border-border px-4 py-3">
        <div className="flex items-center gap-3">
          <Skeleton className="size-11 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1">
            {Array.from({ length: headerLines }).map((_, i) => (
              <Skeleton
                key={i}
                className={
                  i === 0 ? "h-4 w-[45%] rounded" : "mt-2 h-3 w-[60%] rounded"
                }
              />
            ))}
          </div>
          <Skeleton className="h-6 w-[130px] shrink-0 rounded-full" />
        </div>
      </div>

      {/* Message stream skeleton */}
      <div className="flex-1 overflow-y-auto bg-background">
        <div
          className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-5"
          role="status"
          aria-live="polite"
        >
          <Skeleton className="mx-auto h-6 w-24 rounded-full" />

          {Array.from({ length: messageCount }).map((_, i) => {
            const isOwn = i % 2 === 0;
            return (
              <div
                key={i}
                className={[
                  "flex w-full gap-2.5",
                  isOwn ? "flex-row-reverse" : "flex-row",
                ].join(" ")}
              >
                <Skeleton className="size-8 shrink-0 rounded-full" />
                <div
                  className={[
                    "w-3/4 max-w-[75%] rounded-2xl px-4 py-3",
                    isOwn
                      ? "rounded-tr-md bg-primary-tint"
                      : "rounded-tl-md border border-border bg-card",
                  ].join(" ")}
                >
                  <Skeleton className="h-3 w-24 rounded" />
                  <Skeleton className="mt-2 h-3.5 w-full rounded" />
                  <Skeleton className="mt-1.5 h-3.5 w-2/3 rounded" />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Composer skeleton */}
      <div className="shrink-0 border-t border-border bg-card px-4 py-3">
        <div className="flex items-end gap-2 rounded-2xl border border-border bg-background px-3 py-2">
          <Skeleton className="h-10 flex-1 rounded-lg" />
          <Skeleton className="size-10 shrink-0 rounded-full" />
        </div>
      </div>
    </div>
  );
}
