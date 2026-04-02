"use client";

import { useState } from "react";
import { CalendarDays, Check, UserRoundX } from "lucide-react";
import type { User } from "@/lib/types";
import { isUserOutToday } from "@/lib/task-utils";

type AvailabilityToggleProps = {
  user: User;
  action: (formData: FormData) => void | Promise<void>;
  compact?: boolean;
};

export function AvailabilityToggle({ user, action, compact = false }: AvailabilityToggleProps) {
  const initialStatus = isUserOutToday(user) ? "out" : "in";
  const [status, setStatus] = useState<"in" | "out">(initialStatus);

  return (
    <form action={action} className={`availability-toggle${compact ? " availability-toggle-compact" : ""}`}>
      <input name="availabilityStatus" type="hidden" value={status} />

      <div className="availability-toggle-row">
        <button
          className={`availability-choice ${status === "in" ? "availability-choice-active availability-choice-in" : ""}`}
          onClick={() => setStatus("in")}
          type="button"
        >
          <Check size={14} />
          In
        </button>
        <button
          className={`availability-choice ${status === "out" ? "availability-choice-active availability-choice-out" : ""}`}
          onClick={() => setStatus("out")}
          type="button"
        >
          <UserRoundX size={14} />
          Out
        </button>
      </div>

      {status === "out" ? (
        <div className="availability-toggle-fields">
          <label>
            <CalendarDays size={14} />
            <input defaultValue={user.outUntil || ""} name="outUntil" type="date" />
          </label>
          <input
            defaultValue={user.availabilityNote || ""}
            name="availabilityNote"
            placeholder="Optional note"
          />
        </div>
      ) : null}

      <button className="secondary-button availability-toggle-submit" type="submit">
        {status === "out" ? "Save out" : "Mark in"}
      </button>
    </form>
  );
}
