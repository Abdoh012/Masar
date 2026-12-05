import { Info } from "lucide-react";

import { COMPOSER_NOTICE_COPY } from "./constants";

export function ComposerNotice() {
  return (
    <div className="shrink-0 border-t border-border bg-card px-4 py-3" role="status">
      <div className="flex items-center gap-2 rounded-2xl border border-border bg-background px-3 py-2.5 text-sm text-muted-foreground">
        <Info className="size-4 shrink-0" aria-hidden="true" />
        <p>{COMPOSER_NOTICE_COPY.text}</p>
      </div>
    </div>
  );
}
