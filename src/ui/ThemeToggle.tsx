import { useT } from "../lib/language";
import { setThemePreference, useThemePreference } from "../lib/theme";

export function ThemeToggle() {
  const preference = useThemePreference();
  const t = useT();
  return (
    <select
      aria-label={t("Tema", "Theme")}
      value={preference}
      onChange={(event) => setThemePreference(event.target.value as "system" | "light" | "dark")}
      className="theme-select"
    >
      <option value="system">Auto</option>
      <option value="light">{t("Día", "Light")}</option>
      <option value="dark">{t("Noche", "Dark")}</option>
    </select>
  );
}
