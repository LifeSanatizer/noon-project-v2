"use client";

import { useEffect, useMemo, useState } from "react";
import { LockKeyhole, LogIn } from "lucide-react";
import { signInAction } from "@/app/actions";
import type { Role, User } from "@/lib/types";

type LoginFormProps = {
  nextPath: string;
  roles: Role[];
  users: User[];
  error?: string;
};

const roleLabels: Record<Role, string> = {
  manager: "Manager",
  onsite: "Onsite",
  design: "Design",
};

export function LoginForm({ nextPath, roles, users, error }: LoginFormProps) {
  const [role, setRole] = useState<Role>(roles[0] ?? "manager");
  const [userId, setUserId] = useState("");

  const activeUsers = useMemo(
    () => users.filter((user) => user.isActive && user.role === role).sort((left, right) => left.name.localeCompare(right.name)),
    [role, users],
  );

  useEffect(() => {
    setUserId((current) => (activeUsers.some((user) => user.userId === current) ? current : activeUsers[0]?.userId ?? ""));
  }, [activeUsers]);

  return (
    <>
      {error === "invalid" ? <p className="auth-error">That role, user, or access code was not accepted.</p> : null}
      <form action={signInAction} className="field-grid auth-grid">
        <input name="next" type="hidden" value={nextPath} />
        <label>
          Role
          <select name="role" onChange={(event) => setRole(event.target.value as Role)} value={role}>
            {roles.map((item) => (
              <option key={item} value={item}>
                {roleLabels[item]}
              </option>
            ))}
          </select>
        </label>
        <label>
          {roleLabels[role]} user
          <select disabled={activeUsers.length === 0} name="userId" onChange={(event) => setUserId(event.target.value)} value={userId}>
            {activeUsers.length === 0 ? (
              <option value="">No active {roleLabels[role].toLowerCase()} users</option>
            ) : (
              activeUsers.map((user) => (
                <option key={user.userId} value={user.userId}>
                  {user.name} {user.market ? `· ${user.market}` : ""}
                </option>
              ))
            )}
          </select>
        </label>
        <label>
          Access code
          <input name="password" placeholder="Enter shared access code" required type="password" />
        </label>
        <button className="primary-button auth-submit" type="submit">
          <LockKeyhole size={16} />
          Continue
        </button>
      </form>
    </>
  );
}
