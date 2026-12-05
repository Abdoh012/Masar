import { formatTrainingEndedDate, hasTrainingEnded, HEADER_COPY } from "./constants";

interface TrainingEndedNoteProps {
  /** Training end datetime from backend (raw MySQL datetime). */
  trainingEndsAt: string | null;
  /** Optional custom className for layout variations. */
  className?: string;
}

/**
 * TrainingEndedNote - Muted line shown when training_ends_at is a non-null past date.
 * "Training ended {date} · This conversation stays open."
 * Only renders when the training has actually ended.
 */
export function TrainingEndedNote({
  trainingEndsAt,
  className,
}: TrainingEndedNoteProps) {
  if (!hasTrainingEnded(trainingEndsAt)) {
    return null;
  }

  const formattedDate = formatTrainingEndedDate(trainingEndsAt);

  return (
    <p
      className={[
        "text-xs text-muted-foreground",
        className,
      ].join(" ")}
      aria-live="polite"
    >
      {HEADER_COPY.trainingEndedPrefix}{" "}
      <time dateTime={trainingEndsAt?.replace(" ", "T") ?? ""}>
        {formattedDate}
      </time>{" "}
      {HEADER_COPY.trainingEndedSuffix}
    </p>
  );
}