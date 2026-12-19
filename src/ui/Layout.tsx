import { useEffect } from "react";
import { Link, Outlet, useLocation } from "react-router";
import { useT } from "../lib/language";
import { LanguageSelect } from "./LanguageSelect";
import { ThemeToggle } from "./ThemeToggle";

export function Layout() {
  const location = useLocation();
  const t = useT();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  if (location.pathname.startsWith("/run/")) return <div className="app"><Outlet /></div>;
  return (
    <div className="app">
      <header className="topbar">
        <Link to="/" className="logo" aria-label={t("Journey Tracker, inicio", "Journey Tracker, home")}><span className="journey">JOURNEY</span><span className="tracker">TRACKER</span></Link>
        <span className="spacer" />
        <div className="topbar-actions"><LanguageSelect /><ThemeToggle /></div>
      </header>
      <main className="page"><Outlet /></main>
      <footer className="footer">
        <p>{t("Datos de", "Data from")} <a href="https://pokeapi.co">PokéAPI</a>, <a href="https://github.com/domtronn/nuzlocke.data">nuzlocke.data</a> {t("y", "and")} <a href="https://cacosdex.web.app">cacosdex</a>. {t("Journey Tracker es un proyecto de fans sin afiliación con Nintendo, Creatures, GAME FREAK ni The Pokémon Company.", "Journey Tracker is a fan project not affiliated with Nintendo, Creatures, GAME FREAK or The Pokémon Company.")}</p>
      </footer>
    </div>
  );
}
