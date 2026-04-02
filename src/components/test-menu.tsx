"use client";

import { useEffect, useState } from "react";
import { Beaker, ChevronDown, Sparkles } from "lucide-react";
import {
  applyEasterEggSettings,
  defaultEasterEggSettings,
  readEasterEggSettings,
  TOPBAR_THEME_STORAGE_KEY,
  VINU_POPUP_EVENT,
  writeEasterEggSettings,
  type EasterEggKey,
  type EasterEggSettings,
} from "@/lib/easter-eggs";

const themeOptions = [
  { value: "auto", label: "Auto" },
  { value: "morning", label: "Morning" },
  { value: "evening", label: "Evening" },
  { value: "night", label: "Night" },
] as const;

const easterEggOptions: Array<{ key: EasterEggKey; label: string }> = [
  { key: "camelCrossing", label: "Camel crossing" },
  { key: "festivalMode", label: "Festival mode" },
  { key: "sandstormMode", label: "Sandstorm mode" },
  { key: "holidaySkin", label: "Holiday skin" },
  { key: "avatarFlair", label: "Avatar flair" },
  { key: "launchGlow", label: "Launch glow" },
  { key: "microMessages", label: "Dubai micro-messages" },
];

export function TestMenu() {
  const [open, setOpen] = useState(false);
  const [themeOverride, setThemeOverride] = useState(
    () => (typeof window !== "undefined" ? window.localStorage.getItem(TOPBAR_THEME_STORAGE_KEY) || "auto" : "auto"),
  );
  const [eggSettings, setEggSettings] = useState<EasterEggSettings>(() =>
    typeof window !== "undefined" ? readEasterEggSettings() : defaultEasterEggSettings,
  );

  useEffect(() => {
    applyEasterEggSettings(eggSettings);
  }, [eggSettings]);

  function setOverride(value: string) {
    window.localStorage.setItem(TOPBAR_THEME_STORAGE_KEY, value);
    window.dispatchEvent(new Event("noon-theme-override-change"));
    setThemeOverride(value);
  }

  function setEggSetting(key: EasterEggKey, value: boolean) {
    const next = {
      ...eggSettings,
      [key]: value,
    };
    setEggSettings(next);
    writeEasterEggSettings(next);
  }

  function setAllEggs(enabled: boolean) {
    const next = Object.fromEntries(easterEggOptions.map((option) => [option.key, enabled])) as EasterEggSettings;
    setEggSettings(next);
    writeEasterEggSettings(next);
  }

  return (
    <div className={`test-menu ${open ? "test-menu-open" : ""}`}>
      <button className="test-menu-trigger" onClick={() => setOpen((current) => !current)} type="button">
        <Beaker size={16} />
        Test menu
        <ChevronDown className="test-menu-chevron" size={14} />
      </button>

      {open ? (
        <div className="test-menu-panel">
          <div className="test-menu-header">
            <span className="panel-title">
              <Sparkles size={14} />
              Theme override
            </span>
            <small>Temporary testing only</small>
          </div>

          <div className="test-menu-options">
            {themeOptions.map((option) => (
              <button
                className={`test-menu-option ${themeOverride === option.value ? "test-menu-option-active" : ""}`}
                key={option.value}
                onClick={() => setOverride(option.value)}
                type="button"
              >
                {option.label}
              </button>
            ))}
          </div>

          <div className="test-menu-header test-menu-section-head">
            <span className="panel-title">
              <Sparkles size={14} />
              Easter eggs
            </span>
            <small>Fun toggles</small>
          </div>

          <div className="test-menu-actions">
            <button className="test-menu-option" onClick={() => setAllEggs(true)} type="button">
              Enable all
            </button>
            <button className="test-menu-option" onClick={() => setAllEggs(false)} type="button">
              Disable all
            </button>
            <button
              className="test-menu-option"
              onClick={() => window.dispatchEvent(new Event(VINU_POPUP_EVENT))}
              type="button"
            >
              Trigger Vinu popup
            </button>
          </div>

          <div className="test-menu-toggles">
            {easterEggOptions.map((option) => (
              <label className="test-menu-toggle-row" key={option.key}>
                <span>{option.label}</span>
                <input
                  checked={eggSettings[option.key]}
                  onChange={(event) => setEggSetting(option.key, event.target.checked)}
                  type="checkbox"
                />
              </label>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
