import { UserRound } from "lucide-react";
import clsx from "clsx";

type AvatarProps = {
  name?: string;
  avatarUrl?: string;
  size?: "sm" | "md" | "lg";
  flairRole?: "manager" | "onsite" | "design" | "workspace";
  festive?: boolean;
};

function getInitials(name?: string) {
  if (!name) return "";
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function Avatar({ name, avatarUrl, size = "md", flairRole = "workspace", festive = false }: AvatarProps) {
  const initials = getInitials(name);

  return (
    <div className={clsx("avatar", `avatar-${size}`, `avatar-role-${flairRole}`, festive && "avatar-festive")} aria-label={name || "Profile avatar"}>
      {avatarUrl ? (
        <div
          className="avatar-image"
          style={{
            backgroundImage: `url("${avatarUrl}")`,
          }}
        />
      ) : initials ? (
        <span className="avatar-initials">{initials}</span>
      ) : (
        <UserRound size={size === "lg" ? 18 : 14} />
      )}
    </div>
  );
}
