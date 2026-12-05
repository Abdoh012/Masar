import { fetchConversations, fetchViewer } from "@/features/messages/api";
import { buildViewerContext } from "@/features/messages/lib/view";
import { normalizeConversationPage } from "@/features/messages/lib/normalize";
import { ConversationListEmpty } from "./ConversationListEmpty";
import { ConversationListPane } from "./ConversationListPane";

export async function ConversationListContainer() {
  const [viewer, envelope] = await Promise.all([
    fetchViewer(),
    fetchConversations(),
  ]);

  const viewerContext = buildViewerContext(viewer);
  const { items, pagination } = normalizeConversationPage(
    envelope,
    viewerContext,
  );

  return items.length > 0 ? (
    <ConversationListPane
      conversations={items}
      pagination={pagination}
      viewer={viewerContext}
    />
  ) : (
    <ConversationListEmpty viewerRole={viewerContext.role} />
  );
}
