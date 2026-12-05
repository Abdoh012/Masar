import type { Metadata } from "next";

import { NoSelectionPane } from "@/features/messages";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Messages",
};

export default function MessagesPage() {
  return <NoSelectionPane />;
}
