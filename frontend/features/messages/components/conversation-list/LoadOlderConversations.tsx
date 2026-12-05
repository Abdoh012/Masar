import { useTransition } from "react";
import { ChevronDown, Loader2 } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import { refreshConversationList } from "@/features/messages/actions";
import { normalizeConversationPage } from "@/features/messages/lib/normalize";
import type { ViewerContext } from "@/features/messages/lib/view";
import type { ConversationListPage } from "@/features/messages/types";
import { showError } from "@/shared/lib/notifications";
import { LOAD_OLDER_COPY } from "./constants";

interface LoadOlderConversationsProps {
  nextPage: number;
  viewer: ViewerContext;
  onLoad: (page: ConversationListPage) => void;
}

export function LoadOlderConversations({
  nextPage,
  viewer,
  onLoad,
}: LoadOlderConversationsProps) {
  const [isPending, startTransition] = useTransition();

  const handleLoad = () => {
    if (isPending) return;

    startTransition(async () => {
      const result = await refreshConversationList(nextPage);

      if (result.success && result.items && result.pagination) {
        onLoad(
          normalizeConversationPage(
            { items: result.items, pagination: result.pagination },
            viewer,
          ),
        );
        return;
      }

      // Keep the control enabled so the load can be retried.
      showError(result.error ?? LOAD_OLDER_COPY.errorFallback);
    });
  };

  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={handleLoad}
      disabled={isPending}
      aria-label={LOAD_OLDER_COPY.label}
      className="w-full gap-1.5 text-xs font-medium text-muted-foreground"
    >
      {isPending ? (
        <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />
      ) : (
        <ChevronDown className="size-3.5" aria-hidden="true" />
      )}
      <span>
        {isPending ? LOAD_OLDER_COPY.loadingLabel : LOAD_OLDER_COPY.label}
      </span>
    </Button>
  );
}
