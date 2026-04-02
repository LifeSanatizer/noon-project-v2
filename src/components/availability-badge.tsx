import { CircleDot } from "lucide-react";
import { isUserOutToday } from "@/lib/task-utils";
import type { User } from "@/lib/types";

type AvailabilityBadgeProps = {
  user: User;
};

export function AvailabilityBadge({ user }: AvailabilityBadgeProps) {
  const isOut = isUserOutToday(user);

  return (
    <span className={`availability-badge ${isOut ? "availability-badge-out" : "availability-badge-in"}`}>
      <CircleDot size={12} />
      {isOut ? `Out today${user.outUntil ? ` until ${user.outUntil}` : ""}` : "In today"}
    </span>
  );
}
