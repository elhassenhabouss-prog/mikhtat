import { useSyncExternalStore } from "react";
import type { Lang } from "./i18n";

export type Settings = {
  lang: Lang;
  theme: "light" | "dark" | "system";
  canvasBgLight: string;
  canvasBgDark: string;
  gridSize: number;
  gridDefault: boolean;
  snapToGrid: boolean;
  smartGuides: boolean;
  shapeRecognition: boolean;
  autosave: boolean;
  autosaveDelay: number; // ms
  restoreLast: boolean;
  minimap: boolean;
  panelCollapsed: boolean;
  sort: "updated" | "created" | "name";
};

const KEY = "mikhtat:settings";
export const defaults: Settings = {
  lang: "ar",
  theme: "system",
  canvasBgLight: "ivory",
  canvasBgDark: "#141615",
  gridSize: 20,
  gridDefault: true,
  snapToGrid: false,
  smartGuides: true,
  shapeRecognition: false,
  autosave: true,
  autosaveDelay: 700,
  restoreLast: true,
  minimap: true,
  panelCollapsed: false,
  sort: "updated",
};

let state: Settings = load();
const listeners = new Set<() => void>();

function load(): Settings {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(KEY) || "{}") };
  } catch {
    return { ...defaults };
  }
}

export function getSettings() {
  return state;
}

export function setSettings(patch: Partial<Settings>) {
  state = { ...state, ...patch };
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* quota */ }
  applyDocument();
  listeners.forEach((l) => l());
}

const mq = typeof matchMedia !== "undefined" ? matchMedia("(prefers-color-scheme: dark)") : null;
mq?.addEventListener("change", () => { applyDocument(); listeners.forEach((l) => l()); });

export function resolvedTheme(s: Settings = state): "light" | "dark" {
  return s.theme === "system" ? (mq?.matches ? "dark" : "light") : s.theme;
}

export function applyDocument() {
  const root = document.documentElement;
  root.dataset.theme = resolvedTheme();
  root.lang = state.lang;
  root.dir = state.lang === "ar" ? "rtl" : "ltr";
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useSettings(): [Settings, typeof setSettings] {
  const s = useSyncExternalStore(subscribe, () => state);
  return [s, setSettings];
}

/** re-render on theme media change too */
export function useResolvedTheme() {
  useSettings();
  return resolvedTheme();
}
