"use client";

import { useState } from "react";

import { cn } from "@/shared/lib/utils";
import { formatMessageClock } from "@/shared/lib/dates";
import { ConversationAvatar } from "../shared/ConversationAvatar";
import { SelfAvatar } from "../shared/SelfAvatar";
import { EditMessageField } from "./EditMessageField";
import { MessageActions } from "./MessageActions";
import { MESSAGE_ITEM_COPY } from "./constants";
import type { Message } from "@/features/messages/types";

interface MessageItemProps {
  message: Message;
  counterpartName: string;
  applicationStatus: string;
  conversationId: number;
  className?: string;
}

export function MessageItem({
  message,
  counterpartName,
  applicationStatus,
  conversationId,
  className,
}: MessageItemProps) {
  const [isEditing, setIsEditing] = useState(false);

  const { isOwn } = message;

  const time = formatMessageClock(message.createdAt);
  const editTime =
    message.isEdited && message.updatedAt
      ? formatMessageClock(message.updatedAt)
      : null;

  const showActions = !isEditing && isOwn && applicationStatus !== "withdrawn";

  return (
    <article
      data-message-id={message.id}
      className={cn(
        "flex w-full gap-2.5 mb-5",
        isOwn ? "flex-row-reverse" : "flex-row",
        className,
      )}
    >
      {isOwn ? (
        <SelfAvatar />
      ) : (
        <ConversationAvatar name={counterpartName} size="sm" />
      )}

      <div
        className={cn(
          "flex w-full min-w-0  flex-col gap-1",
          isOwn ? "items-end" : "items-start",
        )}
      >
        {isEditing ? (
          <div className="w-full rounded-2xl border border-border bg-card px-4 py-3 shadow-card">
            <EditMessageField
              messageId={message.id}
              conversationId={conversationId}
              initialBody={message.body}
              onSave={() => {
                setIsEditing(false);
              }}
              onCancel={() => setIsEditing(false)}
            />
          </div>
        ) : (
          <div
            className={cn(
              "w-fit max-w-full px-4 py-3 shadow-card",
              isOwn
                ? "rounded-2xl rounded-tr-md bg-primary text-primary-foreground"
                : "rounded-2xl rounded-tl-md border border-border bg-card text-foreground",
            )}
          >
            <p
              className={cn(
                "text-xs font-semibold",
                isOwn ? "text-primary-foreground/80" : "text-secondary-text",
              )}
            >
              {isOwn ? MESSAGE_ITEM_COPY.ownSenderLabel : counterpartName}
            </p>

            <p className="mt-1 text-sm">{message.body}</p>
          </div>
        )}

        <div
          className={cn(
            "flex flex-wrap items-center gap-1.5 px-1 text-[11px] leading-none text-muted-foreground",
            isOwn && "justify-end",
          )}
        >
          <time
            dateTime={message.createdAt.replace(" ", "T")}
            aria-label={`${MESSAGE_ITEM_COPY.sentAtPrefix} ${time}`}
            className="font-mono whitespace-nowrap"
          >
            {time}
          </time>

          {message.isEdited && editTime && (
            <span
              className="inline-flex items-center gap-1 whitespace-nowrap text-muted-foreground/80"
              aria-label={`${MESSAGE_ITEM_COPY.editedLabel} ${MESSAGE_ITEM_COPY.editedAtPrefix} ${editTime}`}
            >
              <span aria-hidden="true">·</span>
              <span>
                {MESSAGE_ITEM_COPY.editedLabel}{" "}
                {MESSAGE_ITEM_COPY.editedAtPrefix}{" "}
                <span className="font-mono">{editTime}</span>
              </span>
            </span>
          )}

          {showActions && (
            <MessageActions
              messageId={message.id}
              conversationId={conversationId}
              isWithdrawn={applicationStatus === "withdrawn"}
              onEdit={() => setIsEditing(true)}
            />
          )}
        </div>
      </div>
    </article>
  );
}
