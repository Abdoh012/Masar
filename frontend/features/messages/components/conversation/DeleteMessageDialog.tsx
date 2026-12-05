"use client";

import { Loader2 } from "lucide-react";
import { useEffect } from "react";
import { Dialog } from "radix-ui";
import { Button } from "@/shared/components/ui/button";
import { deleteMessage } from "@/features/messages/actions";
import { useFormFeedBack } from "@/shared/hooks/useFormFeedback";

import { DELETE_MESSAGE_COPY } from "./constants";

interface DeleteMessageDialogProps {
  /** Whether the dialog is open. */
  open: boolean;
  /** Message ID for the delete action. */
  messageId: number;
  /** Conversation ID for the delete action. */
  conversationId: number;
  /** Callback when deletion is confirmed. */
  onConfirm?: () => void;
  /** Callback when dialog is cancelled. */
  onCancel?: () => void;
}

/**
 * DeleteMessageDialog - Confirmation dialog for message deletion.
 * "Delete this message?"; destructive confirm; Cancel focus.
 * Failure keeps message visible; empty-thread restoration when last message deleted.
 * Uses Radix Dialog (shared pattern from certificates).
 * Uses shared useFormFeedBack hook for toast feedback.
 */
export function DeleteMessageDialog({
  open,
  messageId,
  conversationId,
  onConfirm,
  onCancel,
}: DeleteMessageDialogProps) {
  const { formAction, state, isPending } = useFormFeedBack<{ success: boolean }>(
    deleteMessage,
    { success: false }
  );

  useEffect(() => {
    if (state.success) {
      onConfirm?.();
    }
  }, [state.success, onConfirm]);

  const handleCancel = () => {
    onCancel?.();
  };

  const handleOpenChange = (newOpen: boolean) => {
    if (!newOpen) {
      onCancel?.();
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={handleOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay
          className="fixed inset-0 z-50 bg-black/50 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0"
          onClick={handleCancel}
        />
        <Dialog.Content
          data-slot="delete-message-dialog"
          className="fixed left-1/2 top-1/2 z-50 flex w-full max-w-md -translate-x-1/2 -translate-y-1/2 flex-col gap-4 rounded-xl border border-border bg-background p-6 shadow-lg data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
        >
          <Dialog.Title className="font-semibold text-foreground">
            {DELETE_MESSAGE_COPY.title}
          </Dialog.Title>

          <Dialog.Description className="text-sm text-muted-foreground">
            {DELETE_MESSAGE_COPY.description}
          </Dialog.Description>

          <form action={formAction}>
            <div className="mt-2 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Dialog.Close asChild>
                <Button
                  variant="outline"
                  size="sm"
                  type="button"
                  onClick={handleCancel}
                  disabled={isPending}
                  autoFocus
                  className="min-h-[44px]"
                >
                  {DELETE_MESSAGE_COPY.cancelLabel}
                </Button>
              </Dialog.Close>
              <Button
                variant="destructive"
                size="sm"
                type="submit"
                disabled={isPending}
                className="min-h-[44px]"
              >
                {isPending ? (
                  <>
                    <Loader2 className="size-4 animate-spin mr-1.5" aria-hidden="true" />
                    {DELETE_MESSAGE_COPY.confirmPendingLabel}
                  </>
                ) : (
                  DELETE_MESSAGE_COPY.confirmLabel
                )}
              </Button>
            </div>
            {/* Hidden fields for server action */}
            <input type="hidden" name="conversation_id" value={String(conversationId)} />
            <input type="hidden" name="message_id" value={String(messageId)} />
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}