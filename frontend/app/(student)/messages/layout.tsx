import { Suspense, type ReactNode } from "react";

import {
  ConversationListContainer,
  ConversationListSkeleton,
  MessagesColumns,
  MessagesShell,
} from "@/features/messages";

export default function MessagesLayout({ children }: { children: ReactNode }) {
  return (
    <MessagesShell>
      <MessagesColumns
        list={
          <Suspense fallback={<ConversationListSkeleton />}>
            <ConversationListContainer />
          </Suspense>
        }
        main={children}
      />
    </MessagesShell>
  );
}
