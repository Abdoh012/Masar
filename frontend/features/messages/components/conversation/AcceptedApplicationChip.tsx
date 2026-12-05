import { SealMark } from "@/shared/components/certificate-document/SealMark";
import { HEADER_COPY } from "./constants";

interface AcceptedApplicationChipProps {
  /** Optional custom className for layout variations. */
  className?: string;
}

/**
 * AcceptedApplicationChip - Small seal mark + "Accepted application" text.
 * Reuses the certificate document SealMark (FR-023) at inline size.
 * Fixed brand strokes; not a status badge — never uses sage.
 */
export function AcceptedApplicationChip({ className }: AcceptedApplicationChipProps) {
  return (
    <span
      className={[
        "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full",
        "bg-primary-tint text-primary-text",
        "text-xs font-medium",
        className,
      ].join(" ")}
    >
      <SealMark className="size-4 flex-shrink-0" />
      <span>{HEADER_COPY.acceptedApplicationLabel}</span>
    </span>
  );
}