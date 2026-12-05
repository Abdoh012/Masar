import { formatDayLabel } from "@/shared/lib/dates";
import { buildDayDividerLabel } from "./constants";

interface MessageDayDividerProps {
  /** Date string (MySQL datetime) for the day divider. */
  date: string;
  /** Optional custom className for layout variations. */
  className?: string;
}

/**
 * MessageDayDivider - Centered day pill (Today / Yesterday / date) between
 * day groups in the thread. Server component (no interactivity).
 */
export function MessageDayDivider({ date, className }: MessageDayDividerProps) {
  const label = formatDayLabel(date);

  if (!label) return null;

  return (
    <div
      className={["flex justify-center py-1", className].join(" ")}
      role="separator"
      aria-label={buildDayDividerLabel(label)}
    >
      <span className="rounded-full border border-border bg-card px-3 py-1 text-[11px] font-medium text-muted-foreground shadow-card">
        {label}
      </span>
    </div>
  );
}
