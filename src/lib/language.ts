import { useSyncExternalStore } from "react";

export type Language = "es" | "en";
export type Translate = (es: string, en: string) => string;

export const LANGUAGES: Record<Language, string> = { es: "Español", en: "English" };

const KEY = "journey-tracker.language";
const listeners = new Set<() => void>();

function readLanguage(): Language {
  try {
    const value = localStorage.getItem(KEY);
    if (value === "es" || value === "en") return value;
  } catch {
    // Private mode: fall back to the browser's language.
  }
  return navigator.language.toLowerCase().startsWith("en") ? "en" : "es";
}

let language = readLanguage();
document.documentElement.lang = language;

export function getLanguage(): Language {
  return language;
}

export function setLanguage(next: Language) {
  language = next;
  document.documentElement.lang = next;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // The choice lasts until reload.
  }
  for (const listener of listeners) listener();
}

export function useLanguage(): Language {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => language,
  );
}

/** `t("Rutas", "Routes")`: the text in the chosen language. */
export function useT(): Translate {
  const current = useLanguage();
  return (es, en) => (current === "es" ? es : en);
}
