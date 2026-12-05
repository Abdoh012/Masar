"use client";

import { useState } from "react";
import { MoreHorizontal, Edit, Trash2 } from "lucide-react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";

import { Button } from "@/shared/components/ui/button";

import { MESSAGE_ACTIONS_COPY } from "./constants";
import { DeleteMessageDialog } from "./DeleteMessageDialog";

interface MessageActionsProps {
  /** Message ID for edit/delete actions. */
  messageId: number;
  /** Conversation ID for server actions. */
  conversationId: number;
  /** Whether the application is withdrawn (suppresses actions). */
  isWithdrawn: boolean;
  /** Callback when Edit is selected from dropdown. */
  onEdit?: () => void;
  /** Callback when Delete is selected from dropdown. */
  onDelete?: () => void;
  /** Optional custom className for layout variations. */
  className?: string;
}

const MENU_ITEM_CLASSES =
  "flex cursor-pointer items-center gap-2 rounded-md px-3 py-2 text-sm outline-none transition-colors data-[highlighted]:bg-background";

export function MessageActions({
  messageId,
  conversationId,
  isWithdrawn,
  onEdit,
  onDelete,
  className,
}: MessageActionsProps) {
  const [isDeleting, setIsDeleting] = useState(false);

  if (isWithdrawn) return null;

  const handleEdit = () => {
    onEdit?.();
  };

  const handleDelete = () => {
    requestAnimationFrame(() => {
      setIsDeleting(true);
      onDelete?.();
    });
  };

  return (
    <div className={["flex items-center", className].join(" ")}>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <Button
            variant="ghost"
            size="icon"
            className="size-7 rounded-full text-muted-foreground hover:bg-muted/70 hover:text-foreground"
            aria-label={MESSAGE_ACTIONS_COPY.moreLabel}
            aria-haspopup="menu"
          >
            <MoreHorizontal className="size-4" aria-hidden="true" />
          </Button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="end"
            sideOffset={4}
            className="z-50 rounded-lg border border-border bg-card p-1 text-foreground shadow-card-lg"
          >
            <DropdownMenu.Item
              onClick={handleEdit}
              className={MENU_ITEM_CLASSES}
              disabled={isDeleting}
            >
              <Edit className="size-4" aria-hidden="true" />
              {MESSAGE_ACTIONS_COPY.editLabel}
            </DropdownMenu.Item>
            <DropdownMenu.Separator className="my-1 h-px bg-border" />
            <DropdownMenu.Item
              onClick={handleDelete}
              className={[MENU_ITEM_CLASSES, "text-destructive"].join(" ")}
              disabled={isDeleting}
            >
              <Trash2 className="size-4" aria-hidden="true" />
              {MESSAGE_ACTIONS_COPY.deleteLabel}
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>

      <DeleteMessageDialog
        open={isDeleting}
        messageId={messageId}
        conversationId={conversationId}
        onConfirm={() => {
          onDelete?.();
          setIsDeleting(false);
        }}
        onCancel={() => setIsDeleting(false)}
      />
    </div>
  );
}
