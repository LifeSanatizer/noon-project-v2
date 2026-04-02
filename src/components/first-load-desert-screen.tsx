"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import type { Role } from "@/lib/types";

const STATUS_LINES = [
  "warming the dunes",
  "aligning launch windows",
  "syncing onsite flow",
  "opening the tracker",
];

type FirstLoadDesertScreenProps = {
  sessionRole: Role | null;
};

export function FirstLoadDesertScreen({ sessionRole }: FirstLoadDesertScreenProps) {
  const pathname = usePathname();
  const [activeLine, setActiveLine] = useState(0);
  const previousPathnameRef = useRef<string | null>(null);
  const roleLabel = sessionRole === "manager" ? "Manager" : sessionRole === "onsite" ? "Onsite" : sessionRole === "design" ? "Design" : "Workspace";

  useEffect(() => {
    const root = document.documentElement;
    const previousPathname = previousPathnameRef.current;
    const isLoginRoute = pathname.startsWith("/login");
    const cameFromLogin = previousPathname?.startsWith("/login") ?? false;
    const shouldPlay = Boolean(previousPathname && (isLoginRoute || cameFromLogin));

    previousPathnameRef.current = pathname;

    if (!shouldPlay) {
      root.dataset.firstLoadScreen = previousPathname ? "done" : "skip";
      return;
    }

    root.dataset.firstLoadScreen = "show";
    setActiveLine(0);

    let cancelled = false;
    let hideTimeout = 0;
    let doneTimeout = 0;
    const start = window.performance.now();

    const lineTimers = STATUS_LINES.map((_, index) =>
      window.setTimeout(() => {
        if (!cancelled) setActiveLine(index);
      }, index * 260),
    );

    const finish = () => {
      const elapsed = window.performance.now() - start;
      const remaining = Math.max(0, 1550 - elapsed);

      hideTimeout = window.setTimeout(() => {
        if (cancelled) return;
        root.dataset.firstLoadScreen = "hide";
        doneTimeout = window.setTimeout(() => {
          if (!cancelled) root.dataset.firstLoadScreen = "done";
        }, 420);
      }, remaining);
    };

    if (document.readyState === "complete") {
      finish();
    } else {
      window.addEventListener("load", finish, { once: true });
    }

    return () => {
      cancelled = true;
      window.removeEventListener("load", finish);
      window.clearTimeout(hideTimeout);
      window.clearTimeout(doneTimeout);
      lineTimers.forEach((timer) => window.clearTimeout(timer));
    };
  }, [pathname]);

  return (
    <div aria-hidden="true" className="first-load-screen">
      <div className="first-load-sky" />
      <div className="first-load-aurora" />
      <div className="first-load-orb" />
      <div className="first-load-cloud first-load-cloud-1" />
      <div className="first-load-cloud first-load-cloud-2" />
      <div className="first-load-cloud first-load-cloud-3" />
      <div className="first-load-star first-load-star-1" />
      <div className="first-load-star first-load-star-2" />
      <div className="first-load-star first-load-star-3" />
      <div className="first-load-star first-load-star-4" />
      <div className="first-load-star first-load-star-5" />
      <div className="first-load-dust first-load-dust-1" />
      <div className="first-load-dust first-load-dust-2" />
      <div className="first-load-dust first-load-dust-3" />
      <div className="first-load-dune first-load-dune-back" />
      <div className="first-load-dune first-load-dune-mid" />
      <div className="first-load-dune first-load-dune-front" />

      <div className="first-load-content">
        <div className="first-load-kicker">Noon Onsite Tracker</div>
        <h1>{roleLabel}</h1>
        <p>Loading the {roleLabel.toLowerCase()} workspace.</p>

        <div className="first-load-progress">
          <span className="first-load-progress-fill" />
        </div>

        <div className="first-load-status-list">
          {STATUS_LINES.map((line, index) => (
            <div
              className={`first-load-status ${index <= activeLine ? "first-load-status-active" : ""}`}
              key={line}
            >
              <span className="first-load-status-dot" />
              {line}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
