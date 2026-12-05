import { User } from "lucide-react";

import { cn } from "@/shared/lib/utils";

interface SelfAvatarProps {
  className?: string;
}

export function SelfAvatar({ className }: SelfAvatarProps) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid size-8 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground",
        className,
      )}
    >
      <User className="size-4" strokeWidth={2} />
    </span>
  );
}
