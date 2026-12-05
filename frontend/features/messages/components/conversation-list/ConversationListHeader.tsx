import { LIST_HEADER_COPY } from "./constants";

export function ConversationListHeader() {
  return (
    <header className="sticky top-0 z-10 shrink-0 border-b border-border bg-card px-5 py-4">
      <h2 className="text-xl font-semibold text-primary-text">
        {LIST_HEADER_COPY.title}
      </h2>
      <p className="mt-1 text-xs text-muted-foreground">
        {LIST_HEADER_COPY.description}
      </p>
    </header>
  );
}
