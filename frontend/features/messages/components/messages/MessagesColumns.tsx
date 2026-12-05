"use client";

import { usePathname } from "next/navigation";

import { PANE_LABELS } from "./constants";

interface MessagesColumnsProps {
  list: React.ReactNode;
  main: React.ReactNode;
}


export function MessagesColumns({ list, main }: MessagesColumnsProps) {
  const pathname = usePathname();
  const isThreadRoute =
    pathname?.includes("/messages/") && pathname !== "/messages";

  return (
    <div className="flex h-full min-h-0 w-full flex-col overflow-hidden lg:flex-row">
      <aside
        aria-label={PANE_LABELS.conversations}
        className="flex min-h-0 flex-col overflow-hidden border-border bg-card lg:h-full lg:w-72 lg:shrink-0 lg:border-r xl:w-80"
      >
        {list}
      </aside>

      <main
        aria-label={PANE_LABELS.thread}
        className={`flex min-h-0 flex-1 flex-col overflow-hidden ${!isThreadRoute ? "items-center justify-center" : ""}`}
      >
        {main}
      </main>
    </div>
  );
}
