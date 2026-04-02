"use client";

export const TOPBAR_THEME_STORAGE_KEY = "noon-topbar-theme-override";
export const EASTER_EGG_STORAGE_KEY = "noon-easter-egg-settings";
export const EASTER_EGG_EVENT = "noon-easter-egg-change";
export const VINU_POPUP_EVENT = "noon-vinu-popup";

export const easterEggKeys = [
  "camelCrossing",
  "festivalMode",
  "sandstormMode",
  "holidaySkin",
  "avatarFlair",
  "launchGlow",
  "microMessages",
] as const;

export type EasterEggKey = (typeof easterEggKeys)[number];

export type EasterEggSettings = Record<EasterEggKey, boolean>;

export const defaultEasterEggSettings: EasterEggSettings = {
  camelCrossing: false,
  festivalMode: false,
  sandstormMode: false,
  holidaySkin: false,
  avatarFlair: true,
  launchGlow: true,
  microMessages: true,
};

export function readThemeOverride() {
  if (typeof window === "undefined") return "auto";
  return window.localStorage.getItem(TOPBAR_THEME_STORAGE_KEY) || "auto";
}

export function readEasterEggSettings(): EasterEggSettings {
  if (typeof window === "undefined") return defaultEasterEggSettings;

  try {
    const raw = window.localStorage.getItem(EASTER_EGG_STORAGE_KEY);
    if (!raw) return defaultEasterEggSettings;
    const parsed = JSON.parse(raw) as Partial<EasterEggSettings>;
    return {
      ...defaultEasterEggSettings,
      ...parsed,
    };
  } catch {
    return defaultEasterEggSettings;
  }
}

export function writeEasterEggSettings(next: EasterEggSettings) {
  window.localStorage.setItem(EASTER_EGG_STORAGE_KEY, JSON.stringify(next));
  applyEasterEggSettings(next);
  window.dispatchEvent(new Event(EASTER_EGG_EVENT));
}

export function applyEasterEggSettings(settings: EasterEggSettings) {
  if (typeof document === "undefined") return;

  const root = document.documentElement;

  easterEggKeys.forEach((key) => {
    root.dataset[`egg${key[0].toUpperCase()}${key.slice(1)}`] = settings[key] ? "on" : "off";
  });
}
