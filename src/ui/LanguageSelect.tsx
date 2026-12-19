import { LANGUAGES, setLanguage, useLanguage, type Language } from "../lib/language";

export function LanguageSelect() {
  const language = useLanguage();
  return (
    <select
      aria-label={language === "es" ? "Idioma" : "Language"}
      value={language}
      onChange={(event) => setLanguage(event.target.value as Language)}
      className="theme-select"
    >
      {(Object.keys(LANGUAGES) as Language[]).map((value) => (
        <option key={value} value={value} lang={value}>
          {LANGUAGES[value]}
        </option>
      ))}
    </select>
  );
}
