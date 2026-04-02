"use client";

import { useEffect, useState } from "react";
import { Clock3, Globe2, Landmark } from "lucide-react";

type ClockStripProps = {
  localTimeZone?: string;
  localLabel?: string;
  compact?: boolean;
};

function formatTime(timeZone: string, date: Date) {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZone,
  }).format(date);
}

export function ClockStrip({ localTimeZone, localLabel = "Local time", compact = false }: ClockStripProps) {
  const [now, setNow] = useState<Date | null>(null);
  const [browserTimeZone, setBrowserTimeZone] = useState("UTC");

  useEffect(() => {
    const initialFrame = window.requestAnimationFrame(() => {
      setNow(new Date());
      setBrowserTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC");
    });
    const interval = window.setInterval(() => setNow(new Date()), 1000);
    return () => {
      window.cancelAnimationFrame(initialFrame);
      window.clearInterval(interval);
    };
  }, []);
  const resolvedLocal = localTimeZone || browserTimeZone;

  const clocks = [
    {
      key: "dubai",
      label: "Dubai time",
      timeZone: "Asia/Dubai",
      icon: Landmark,
    },
    {
      key: "system",
      label: "System time",
      timeZone: "UTC",
      icon: Globe2,
    },
    {
      key: "local",
      label: localLabel,
      timeZone: resolvedLocal,
      icon: Clock3,
    },
  ];

  return (
    <section className={`clock-strip${compact ? " clock-strip-compact" : ""}`} aria-label="timezones">
      {clocks.map((clock) => {
        const Icon = clock.icon;

        return (
          <article className="clock-card" key={clock.key}>
            <div className="clock-card-head">
              <Icon size={16} />
              <span>{clock.label}</span>
            </div>
            <strong className="clock-time" suppressHydrationWarning>
              {now ? formatTime(clock.timeZone, now) : "--:--:--"}
            </strong>
            {compact ? null : <small>{clock.timeZone}</small>}
          </article>
        );
      })}
    </section>
  );
}
