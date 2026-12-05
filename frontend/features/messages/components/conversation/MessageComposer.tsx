"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { Loader2, Send } from "lucide-react";

import { Button } from "@/shared/components/ui/button";
import { sendMessage } from "@/features/messages/actions";
import { useFormFeedBack } from "@/shared/hooks/useFormFeedback";
import { COMPOSER_COPY, TEXTAREA_MAX_LINES } from "./constants";
import { cn } from "@/shared/lib/utils";

interface MessageComposerProps {
  conversationId: number;
  onSend?: (messageId: number) => void;
  className?: string;
}

export function MessageComposer({
  conversationId,
  onSend,
  className,
}: MessageComposerProps) {
  const { formAction, state, isPending } = useFormFeedBack<{
    messageId: number;
  }>(sendMessage, { success: false });

  return (
    <form
      action={formAction}
      className={cn(
        "shrink-0 border-t border-border bg-card px-4 py-3",
        className,
      )}
    >
      <div className="flex gap-2 rounded-2xl border border-border bg-background px-3 py-2 transition-shadow focus-within:ring-2 focus-within:ring-ring">
        <label htmlFor="message-body" className="sr-only">
          {COMPOSER_COPY.fieldLabel}
        </label>

        <input
          id="message-body"
          name="body"
          placeholder={COMPOSER_COPY.placeholder}
          disabled={isPending}
          aria-label={COMPOSER_COPY.fieldAriaLabel}
          className="w-full bg-transparent px-1 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none disabled:cursor-not-allowed disabled:opacity-50"
        />
        
        <Button
          type="submit"
          size="icon"
          aria-label={
            isPending ? COMPOSER_COPY.sendingLabel : COMPOSER_COPY.sendLabel
          }
          className="size-10 shrink-0 rounded-full"
        >
          {isPending ? (
            <Loader2 className="size-5 animate-spin" aria-hidden="true" />
          ) : (
            <Send className="size-5" aria-hidden="true" />
          )}
        </Button>
      </div>

      <input
        type="hidden"
        name="conversation_id"
        value={String(conversationId)}
      />
    </form>
  );
}
