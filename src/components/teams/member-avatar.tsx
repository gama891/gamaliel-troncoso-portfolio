import { UserRound } from "lucide-react";

import { cn } from "@/lib/utils";

export function MemberAvatar({ name, className }: { name: string | null; className?: string }) {
  const initials = name?.trim().replace(/^(?:Dr\.|Dra\.|Enf\.|Inst\.|Kine\.|Téc\.)\s+/i, "")
    .split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0]).join("").toUpperCase();
  return (
    <span aria-hidden="true" className={cn("grid size-9 shrink-0 place-items-center rounded-full bg-secondary text-xs font-semibold text-secondary-foreground", className)}>
      {initials || <UserRound className="size-4" />}
    </span>
  );
}
