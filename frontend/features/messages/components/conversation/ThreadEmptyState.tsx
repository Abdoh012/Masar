import { MessageSquare } from "lucide-react";

import { THREAD_EMPTY_COPY } from "./constants";

interface ThreadEmptyStateProps {
  /** Viewer role for role-aware copy. */
  viewerRole: "student" | "company";
  /** Optional custom className for layout variations. */
  className?: string;
}

/**
 * ThreadEmptyState - Empty thread panel with icon tile + "No messages yet" and
 * role-aware context copy (FR-028). Server-rendered markup, no state.
 */
export function ThreadEmptyState({
  viewerRole,
  className,
}: ThreadEmptyStateProps) {
  const copy = THREAD_EMPTY_COPY[viewerRole];

  return (
    <div
      className={[
        "flex flex-1 items-center justify-center bg-background p-8",
        className,
      ].join(" ")}
    >
      <div className="max-w-sm text-center">
        <div className="mx-auto mb-4 grid size-14 place-items-center rounded-2xl bg-primary-tint text-primary-text">
          <MessageSquare className="size-7" strokeWidth={2} aria-hidden="true" />
        </div>
        <h2 className="text-lg font-semibold text-primary-text">
          {copy.title}
        </h2>
        <p className="mt-2 text-sm text-muted-foreground">{copy.description}</p>
      </div>
    </div>
  );
}
