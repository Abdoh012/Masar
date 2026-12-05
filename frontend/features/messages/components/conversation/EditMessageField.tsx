"use client";

import { useState, useEffect } from "react";
import { Loader2 } from "lucide-react";
import { Button } from "@/shared/components/ui/button";
import { editMessage } from "@/features/messages/actions";
import { useFormFeedBack } from "@/shared/hooks/useFormFeedback";

import { EDIT_MESSAGE_COPY } from "./constants";
import { cn } from "@/shared/lib/utils";

interface EditMessageFieldProps {
  messageId: number;
  conversationId: number;
  initialBody: string;
  onSave?: (newBody: string) => void;
  onCancel?: () => void;
  className?: string;
}

export function EditMessageField({
  messageId,
  conversationId,
  initialBody,
  onSave,
  onCancel,
  className,
}: EditMessageFieldProps) {
  const [body, setBody] = useState(initialBody);

  const { formAction, state, isPending } = useFormFeedBack<{
    success: boolean;
  }>(editMessage, { success: false });

  useEffect(() => {
    if (state.success) {
      setBody(initialBody);
      onSave?.(body);
    }
  }, [state.success, body, initialBody, onSave]);

  const handleCancel = (e: React.FormEvent) => {
    e.preventDefault();
    setBody(initialBody);
    onCancel?.();
  };

  return (
    <form action={formAction} className={cn("w-full", className)}>
      <div className="flex flex-col gap-2">
        <textarea
          name="body"
          value={body}
          onChange={(e) => {
            setBody(e.target.value);
          }}
          placeholder={EDIT_MESSAGE_COPY.placeholder}
          disabled={isPending}
          className={
            "w-full bg-background border border-border rounded-lg px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent disabled:opacity-50 disabled:cursor-not-allowed"
          }
          aria-label={EDIT_MESSAGE_COPY.fieldAriaLabel}
        />

        <div className="flex items-center justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleCancel}
            disabled={isPending}
          >
            {EDIT_MESSAGE_COPY.cancelLabel}
          </Button>

          <Button type="submit" variant="default" size="sm" disabled={isPending}>
            {isPending ? (
              <>
                <Loader2
                  className="size-4 animate-spin mr-1.5"
                  aria-hidden="true"
                />
                {EDIT_MESSAGE_COPY.savingLabel}
              </>
            ) : (
              EDIT_MESSAGE_COPY.saveLabel
            )}
          </Button>
        </div>
      </div>

      {/* Hidden fields for server action */}
      <input
        type="hidden"
        name="conversation_id"
        value={String(conversationId)}
      />
      <input type="hidden" name="message_id" value={String(messageId)} />
    </form>
  );
}
