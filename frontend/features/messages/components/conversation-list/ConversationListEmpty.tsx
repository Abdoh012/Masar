import Link from "next/link";
import { Mail } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import { ConversationListHeader } from "./ConversationListHeader";
import { EMPTY_STATE_COPY, EMPTY_STATE_COPY_COMPANY, LIST_NAV_LABEL } from "./constants";

interface ConversationListEmptyProps {
  viewerRole: "student" | "company";
}

/**
 * ConversationListEmpty - Empty state with role-aware copy + CTA.
 * Student: "Conversations appear here when a company accepts one of your applications." → /listings
 * Company (deferred): "Conversations appear here when you accept a student's application." → /company/listings
 */
export function ConversationListEmpty({
  viewerRole,
}: ConversationListEmptyProps) {
  const copy =
    viewerRole === "student" ? EMPTY_STATE_COPY : EMPTY_STATE_COPY_COMPANY;

  return (
    <nav
      aria-label={LIST_NAV_LABEL}
      className="flex h-full min-h-0 w-full flex-col"
    >
      <ConversationListHeader />

      <div className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto p-6">
        <div className="max-w-sm text-center">
          <div className="mx-auto mb-4 grid size-14 place-items-center rounded-2xl bg-primary-tint text-primary-text">
            <Mail className="size-7" strokeWidth={2} aria-hidden="true" />
          </div>
          <h2 className="text-lg font-semibold text-primary-text">
            {copy.title}
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            {copy.description}
          </p>
          <Button asChild variant="default" className="mt-6">
            <Link href={copy.ctaHref}>{copy.ctaLabel}</Link>
          </Button>
        </div>
      </div>
    </nav>
  );
}
