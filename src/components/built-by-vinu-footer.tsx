"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { VINU_POPUP_EVENT } from "@/lib/easter-eggs";

const hoverDelayMs = 3 * 60 * 1000;
const typingDelayMs = 28;
const quote =
  "I built this to make your life easier, for someone I'd never meet, in a moment I'd never see. And I built it to last long after Im gone";

const sakuraBlossoms = [
  { tone: "petals", text: "          ✿      ❀      ✿          " },
  { tone: "petals-soft", text: "     ❀        ✿      ❀        ✿    " },
  { tone: "petals", text: "   ✿      ❀       sakura       ❀   " },
  { tone: "petals-bright", text: "      ❀        ✿      ❀        ✿   " },
  { tone: "petals-soft", text: "          ✿      ❀      ✿          " },
] as const;

export function BuiltByVinuFooter() {
  const [open, setOpen] = useState(false);
  const [typedCount, setTypedCount] = useState(0);
  const hoverTimerRef = useRef<number | null>(null);

  const typedQuote = useMemo(() => quote.slice(0, typedCount), [typedCount]);

  function clearHoverTimer() {
    if (hoverTimerRef.current) {
      window.clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }
  }

  useEffect(() => {
    if (!open) return;

    const interval = window.setInterval(() => {
      setTypedCount((current) => {
        if (current >= quote.length) {
          window.clearInterval(interval);
          return current;
        }

        return current + 1;
      });
    }, typingDelayMs);

    return () => window.clearInterval(interval);
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;

    const dismiss = () => setOpen(false);
    window.addEventListener("keydown", dismiss);

    return () => {
      window.removeEventListener("keydown", dismiss);
    };
  }, [open]);

  useEffect(() => {
    const openNow = () => {
      clearHoverTimer();
      setTypedCount(0);
      setOpen(true);
    };

    window.addEventListener(VINU_POPUP_EVENT, openNow);
    return () => window.removeEventListener(VINU_POPUP_EVENT, openNow);
  }, []);

  function beginHoverWatch() {
    clearHoverTimer();
    hoverTimerRef.current = window.setTimeout(() => {
      setTypedCount(0);
      setOpen(true);
      hoverTimerRef.current = null;
    }, hoverDelayMs);
  }

  useEffect(() => clearHoverTimer, []);

  return (
    <>
      <footer className="built-by-footer">
        <span className="built-by-copy">built by </span>
        <button
          className="built-by-trigger"
          onMouseEnter={beginHoverWatch}
          onMouseLeave={clearHoverTimer}
          onFocus={beginHoverWatch}
          onBlur={clearHoverTimer}
          type="button"
        >
          vinu
        </button>
      </footer>

      {open ? (
        <div
          className="vinu-easter-egg"
          onClick={() => {
            setOpen(false);
            setTypedCount(0);
          }}
          role="presentation"
        >
          <div className="vinu-terminal" role="dialog" aria-label="Built by Vinu message">
            <div className="vinu-terminal-head">
              <span className="vinu-terminal-dot vinu-terminal-dot-red" />
              <span className="vinu-terminal-dot vinu-terminal-dot-amber" />
              <span className="vinu-terminal-dot vinu-terminal-dot-green" />
              <strong>vinu@noon:~/heart</strong>
            </div>
            <div className="vinu-terminal-body">
              <div className="vinu-terminal-line">
                <span className="vinu-terminal-prompt">$</span>
                <span className="vinu-terminal-command">cat message.txt</span>
              </div>
              <p className="vinu-terminal-quote">
                {typedQuote}
                <span className="vinu-terminal-cursor" />
              </p>

              {typedCount >= quote.length ? (
                <div className="vinu-sakura" aria-hidden="true">
                  {sakuraBlossoms.map((line) => (
                    <span className={`vinu-sakura-${line.tone}`} key={`${line.tone}-${line.text}`}>
                      {line.text}
                    </span>
                  ))}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
