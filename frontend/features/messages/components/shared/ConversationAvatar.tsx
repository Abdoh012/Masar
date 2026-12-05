import { toInitials } from "@/shared/lib/initials";
import { cn } from "@/shared/lib/utils";

import { AVATAR_SIZE_CLASSES } from "./constants";

interface ConversationAvatarProps {
  name: string;
  size?: keyof typeof AVATAR_SIZE_CLASSES;
  className?: string;
}

export function ConversationAvatar({
  name,
  size = "md",
  className,
}: ConversationAvatarProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid shrink-0 select-none place-items-center rounded-full bg-primary-tint font-semibold uppercase tracking-wide text-primary-text ring-1 ring-border/60",
        AVATAR_SIZE_CLASSES[size],
        className,
      )}
    >
      {toInitials(name)}
    </span>
  );
}
