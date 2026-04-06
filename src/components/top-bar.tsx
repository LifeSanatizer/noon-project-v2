"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, House, LayoutDashboard, LogOut, Palette, UsersRound } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { ClockStrip } from "@/components/clock-strip";
import {
  applyEasterEggSettings,
  defaultEasterEggSettings,
  EASTER_EGG_EVENT,
  readEasterEggSettings,
} from "@/lib/easter-eggs";
import type { ManagerDashboard, Role, Task, User } from "@/lib/types";

type ActiveProfile = {
  label: string;
  subtitle: string;
  avatarUrl?: string;
  timeZone?: string;
  name?: string;
  role?: "manager" | "onsite" | "design" | "workspace";
};

const baseProfile: ActiveProfile = {
  label: "Workspace",
  subtitle: "No active user",
  role: "workspace",
};

function getDubaiHour(date: Date) {
  return Number(
    new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit",
      hour12: false,
      timeZone: "Asia/Dubai",
    }).format(date),
  );
}

function getTopBarTheme(date: Date) {
  const dubaiHour = getDubaiHour(date);
  if (dubaiHour >= 6 && dubaiHour < 18) return "evening";
  return "night";
}

function formatDubaiDate(date: Date) {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Dubai",
  }).format(date);
}

function isHolidayWindow(date: Date) {
  const dubaiMonth = Number(
    new Intl.DateTimeFormat("en-GB", {
      month: "2-digit",
      timeZone: "Asia/Dubai",
    }).format(date),
  );
  const dubaiDay = Number(
    new Intl.DateTimeFormat("en-GB", {
      day: "2-digit",
      timeZone: "Asia/Dubai",
    }).format(date),
  );

  return dubaiMonth === 3 || dubaiMonth === 4 || (dubaiMonth === 12 && dubaiDay <= 5);
}

function getDubaiMicroMessage(date: Date, dashboard?: ManagerDashboard | null) {
  const dubaiHour = getDubaiHour(date);

  if (dashboard && dashboard.counts.goLiveToday === 0 && dashboard.counts.briefsDueToday === 0 && dashboard.counts.impactedCoverage === 0) {
    return "Runway clear";
  }

  if (dubaiHour < 6) return "Late night push";
  if (dubaiHour < 10) return "Briefing window";
  if (dubaiHour < 16) return "Prime launch hours";
  if (dubaiHour < 19) return "Sunset soon";
  return "Wrap-up drift";
}

type TopBarProps = {
  sessionRole: Role | null;
  sessionUserId: string | null;
  sessionUserName: string | null;
};

export function TopBar({ sessionRole, sessionUserId, sessionUserName }: TopBarProps) {
  const pathname = usePathname();
  const [profile, setProfile] = useState<ActiveProfile>(baseProfile);
  const [now, setNow] = useState<Date | null>(null);
  const [eggSettings, setEggSettings] = useState(defaultEasterEggSettings);
  const [managerHealth, setManagerHealth] = useState<ManagerDashboard | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadProfile() {
      if (!sessionRole) {
        setProfile({
          label: "Workspace",
          subtitle: "Sign in to continue",
          role: "workspace",
        });
        return;
      }

      async function loadSelectedSessionUser() {
        if (!sessionUserId) {
          setProfile({
            label: sessionUserName || (sessionRole === "manager" ? "Manager workspace" : sessionRole === "design" ? "Design workspace" : "Onsite workspace"),
            subtitle: sessionRole === "manager" ? "Team overview" : sessionRole === "design" ? "Asset tracking" : "Choose your workspace",
            role: sessionRole || "workspace",
          });
          return true;
        }

        const response = await fetch(`/api/users/${sessionUserId}`);
        if (!response.ok || cancelled) return false;
        const user = (await response.json()) as User;
        if (cancelled) return false;
        setProfile({
          label: user.name,
          subtitle: `${user.role} · ${user.market}`,
          avatarUrl: user.avatarUrl,
          timeZone: user.timeZone,
          name: user.name,
          role: user.role,
        });
        return true;
      }

      if (pathname.startsWith("/onsite/") && pathname !== "/onsite") {
        const ownerId = pathname.split("/")[2];
        if (!ownerId) return;
        const response = await fetch(`/api/users/${ownerId}`);
        if (!response.ok || cancelled) return;
        const user = (await response.json()) as User;
        if (cancelled) return;
        setProfile({
          label: user.name,
          subtitle: `${user.role} · ${user.market}`,
          avatarUrl: user.avatarUrl,
          timeZone: user.timeZone,
          name: user.name,
          role: user.role,
        });
        return;
      }

      if (pathname.startsWith("/tasks/")) {
        const taskId = pathname.split("/")[2];
        if (!taskId) return;
        const taskResponse = await fetch(`/api/tasks/${taskId}`);
        if (!taskResponse.ok || cancelled) return;
        const task = (await taskResponse.json()) as Task;

        if (task.assignedOwner) {
          const userResponse = await fetch(`/api/users/${task.assignedOwner}`);
          if (!userResponse.ok || cancelled) return;
          const user = (await userResponse.json()) as User;
          if (cancelled) return;
          setProfile({
            label: user.name,
            subtitle: `Task owner · ${user.market}`,
            avatarUrl: user.avatarUrl,
            timeZone: user.timeZone,
            name: user.name,
            role: user.role,
          });
          return;
        }

        setProfile({
          label: "Task view",
          subtitle: "No assigned owner",
          role: "workspace",
        });
        return;
      }

      if (pathname === "/manager") {
        await loadSelectedSessionUser();
        return;
      }

      if (pathname === "/design") {
        await loadSelectedSessionUser();
        return;
      }

      if (pathname === "/onsite") {
        await loadSelectedSessionUser();
        return;
      }

      if (!(await loadSelectedSessionUser())) {
        setProfile(baseProfile);
      }
    }

    void loadProfile();

    return () => {
      cancelled = true;
    };
  }, [pathname, sessionRole, sessionUserId, sessionUserName]);

  useEffect(() => {
    const initialFrame = window.requestAnimationFrame(() => setNow(new Date()));
    const interval = window.setInterval(() => setNow(new Date()), 30000);
    return () => {
      window.cancelAnimationFrame(initialFrame);
      window.clearInterval(interval);
    };
  }, []);

  useEffect(() => {
    const syncEasterEggs = () => {
      const next = readEasterEggSettings();
      setEggSettings(next);
      applyEasterEggSettings(next);
    };

    syncEasterEggs();
    window.addEventListener(EASTER_EGG_EVENT, syncEasterEggs);
    window.addEventListener("storage", syncEasterEggs);

    return () => {
      window.removeEventListener(EASTER_EGG_EVENT, syncEasterEggs);
      window.removeEventListener("storage", syncEasterEggs);
    };
  }, []);

  useEffect(() => {
    if (!sessionRole || sessionRole !== "manager" || pathname !== "/manager" || !eggSettings.microMessages) {
      setManagerHealth(null);
      return;
    }

    let cancelled = false;

    async function loadManagerHealth() {
      const response = await fetch("/api/dashboard/manager");
      if (!response.ok || cancelled) return;
      const dashboard = (await response.json()) as ManagerDashboard;
      if (!cancelled) setManagerHealth(dashboard);
    }

    void loadManagerHealth();

    return () => {
      cancelled = true;
    };
  }, [eggSettings.microMessages, pathname, sessionRole]);

  const links = useMemo(
    () =>
      [
        { href: "/", label: "Home", icon: House, roles: ["manager", "onsite", "design"] as Role[] },
        { href: "/onsite", label: "Onsite", icon: UsersRound, roles: ["manager", "onsite"] as Role[] },
        { href: "/manager", label: "Manager", icon: LayoutDashboard, roles: ["manager"] as Role[] },
        { href: "/design", label: "Design", icon: Palette, roles: ["manager", "design"] as Role[] },
      ].filter((link) => (sessionRole ? link.roles.includes(sessionRole) : false)),
    [sessionRole],
  );

  const resolvedNow = now ?? new Date("2026-01-01T00:00:00.000Z");
  const theme = getTopBarTheme(resolvedNow);
  const dubaiDate = now ? formatDubaiDate(now) : "";
  const holidayActive = eggSettings.holidaySkin || isHolidayWindow(resolvedNow);
  const microMessage = now && eggSettings.microMessages ? getDubaiMicroMessage(now, managerHealth) : "";

  async function handleSignOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.assign("/login");
  }

  return (
    <nav
      className={`top-nav top-nav-theme-${theme} ${eggSettings.festivalMode ? "top-nav-festival" : ""} ${holidayActive ? "top-nav-holiday" : ""} ${eggSettings.sandstormMode ? "top-nav-sandstorm" : ""}`}
    >
      <div aria-hidden="true" className="top-nav-desert">
        <span className="top-nav-sky-glow" />
        <span className="top-nav-cloud top-nav-cloud-1" />
        <span className="top-nav-cloud top-nav-cloud-2" />
        <span className="top-nav-star top-nav-star-1" />
        <span className="top-nav-star top-nav-star-2" />
        <span className="top-nav-star top-nav-star-3" />
        <span className="top-nav-star top-nav-star-4" />
        <span className="top-nav-bird top-nav-bird-1" />
        <span className="top-nav-bird top-nav-bird-2" />
        <span className="top-nav-bird top-nav-bird-3" />
        <span className="top-nav-camel top-nav-camel-1" />
        <span className="top-nav-camel top-nav-camel-2" />
        <span className="top-nav-lantern top-nav-lantern-1" />
        <span className="top-nav-lantern top-nav-lantern-2" />
        <span className="top-nav-sand top-nav-sand-1" />
        <span className="top-nav-sand top-nav-sand-2" />
        <span className="top-nav-sand top-nav-sand-3" />
        <span className="top-nav-dune top-nav-dune-back" />
        <span className="top-nav-dune top-nav-dune-front" />
        <span className="top-nav-orb" />
      </div>
      <div className="top-nav-links">
        {links.map((link) => {
          const Icon = link.icon;

          return (
            <Link key={link.href} href={link.href}>
              <Icon size={16} />
              {link.label}
            </Link>
          );
        })}
      </div>

      <div className="top-nav-meta">
        <div className="top-nav-date">
          <CalendarDays size={14} />
          <div className="top-nav-date-copy">
            <span suppressHydrationWarning>{dubaiDate || "Loading Dubai date..."}</span>
            {microMessage ? <small>{microMessage}</small> : null}
          </div>
        </div>
        <ClockStrip compact localLabel={profile.name ? `${profile.name} local` : "Local"} localTimeZone={profile.timeZone} />
        <div className="top-nav-profile">
          <Avatar avatarUrl={profile.avatarUrl} flairRole={profile.role} festive={eggSettings.festivalMode || holidayActive} name={profile.name || profile.label} />
          <div className="top-nav-profile-copy">
            <strong>{profile.label}</strong>
            <span>{sessionRole ? `${profile.subtitle} · ${sessionRole} access` : "Sign in required"}</span>
          </div>
        </div>
        {sessionRole ? (
          <button className="top-nav-auth-button" onClick={handleSignOut} type="button">
            <LogOut size={14} />
            Sign out
          </button>
        ) : (
          <Link className="top-nav-auth-button" href="/login">
            Open sign in
          </Link>
        )}
      </div>
    </nav>
  );
}
