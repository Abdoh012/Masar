import Link from "next/link";
import { Briefcase } from "lucide-react";

import { cn } from "@/shared/lib/utils";
import type { ConversationSummary } from "@/features/messages/types";
import { ConversationAvatar } from "../shared/ConversationAvatar";
import {
  buildConversationRowLabel,
  buildPreviewLine,
  formatLastActivity,
} from "./constants";

interface ConversationRowProps {
  summary: ConversationSummary;
  isSelected: boolean;
}

export function ConversationRow({
  summary,
  isSelected,
}: ConversationRowProps) {
  const preview = buildPreviewLine(summary);
  const time = formatLastActivity(summary.lastActivityAt);

  return (
    <Link
      href={`/messages/${summary.id}`}
      aria-current={isSelected ? "page" : undefined}
      aria-label={buildConversationRowLabel(summary)}
      className={cn(
        "relative flex w-full items-start gap-3 rounded-xl px-3 py-3 transition-colors",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        isSelected
          ? "bg-primary-tint before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-full before:bg-secondary"
          : "hover:bg-background",
      )}
    >
      <ConversationAvatar name={summary.counterpartName} size="md" />

      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className="truncate font-semibold text-foreground">
            {summary.counterpartName}
          </span>
          <time
            dateTime={summary.lastActivityAt.replace(" ", "T")}
            className="shrink-0 font-mono text-[11px] text-muted-foreground"
          >
            {time}
          </time>
        </div>

        <p className="mt-0.5 truncate text-sm text-muted-foreground">
          {preview}
        </p>

        <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
          <Briefcase className="size-3 shrink-0" aria-hidden="true" />
          <span className="truncate">{summary.trainingTitle}</span>
        </p>
      </div>
    </Link>
  );
}
