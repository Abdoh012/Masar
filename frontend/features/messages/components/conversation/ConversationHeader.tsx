import Link from "next/link";
import { Briefcase, ChevronLeft } from "lucide-react";

import { ConversationAvatar } from "../shared/ConversationAvatar";
import { AcceptedApplicationChip } from "./AcceptedApplicationChip";
import { TrainingEndedNote } from "./TrainingEndedNote";
import { HEADER_COPY } from "./constants";
import type { ConversationSummary } from "@/features/messages/types";

interface ConversationHeaderProps {
  /** Resolved conversation summary with counterpart name, training title, etc. */
  summary: ConversationSummary;
  /** Training end datetime from backend (raw MySQL datetime). */
  trainingEndsAt: string | null;
  /** Optional custom className for layout variations. */
  className?: string;
}

/**
 * ConversationHeader - Thread header with counterpart identity, training
 * title, "Accepted application" chip, and the training-ended note.
 * The mobile-only back link keeps the thread from being a dead end below lg.
 * Server component (no hooks) — rendered inside the client thread container.
 */
export function ConversationHeader({
  summary,
  trainingEndsAt,
  className,
}: ConversationHeaderProps) {
  return (
    <header
      className={[
        "shrink-0 border-b border-border bg-card px-4 py-3",
        className,
      ].join(" ")}
    >
      <Link
        href="/messages"
        className="mb-2 inline-flex items-center gap-0.5 rounded-md text-xs font-medium text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring lg:hidden"
      >
        <ChevronLeft className="size-4" aria-hidden="true" />
        {HEADER_COPY.backLabel}
      </Link>

      <div className="flex items-center gap-3">
        <ConversationAvatar name={summary.counterpartName} size="lg" />

        <div className="min-w-0 flex-1">
          <h1 className="truncate text-base font-semibold text-foreground">
            {summary.counterpartName}
          </h1>
          <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted-foreground">
            <Briefcase className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{summary.trainingTitle}</span>
          </p>
        </div>

        <AcceptedApplicationChip className="shrink-0" />
      </div>

      <TrainingEndedNote trainingEndsAt={trainingEndsAt} className="mt-2" />
    </header>
  );
}
