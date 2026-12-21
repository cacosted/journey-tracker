import { useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { getCustomizedGame, getGameForEditor } from "../data/customizations";
import { getPokemonKey } from "../data/pokeapi";
import { generateId, getRunSettings, getTeamIds, loadGameCustomizations, loadRuns, saveGameCustomizations, saveRuns } from "../data/storage";
import { isAvailableStatus } from "../data/statuses";
import type { Encounter, ProgressStep, Route, Run, RunSettings } from "../data/types";
import { BossRow } from "../routes/BossRow";
import { EncounterRow } from "../routes/EncounterRow";
import { useLanguage, useT } from "../lib/language";
import { normalize, placeName, placeSearchText, pokemonSearchText } from "../lib/names";
import { LanguageSelect } from "../ui/LanguageSelect";
import { ThemeToggle } from "../ui/ThemeToggle";
import { VersionSelect } from "../ui/VersionSelect";
import { BoxView } from "./BoxView";
import { JourneyEditor } from "./JourneyEditor";
import { GraveView } from "./GraveView";
import { TeamBar } from "./TeamBar";

type MainTab = "game" | "box" | "grave";
type GameFilter = "nuzlocke" | "routes" | "bosses" | "upcoming";

const STARTER_TYPES: Record<string, "fire" | "water" | "grass"> = {
  bulbasaur: "grass", chikorita: "grass", treecko: "grass", turtwig: "grass", snivy: "grass", chespin: "grass", rowlet: "grass", grookey: "grass", sprigatito: "grass",
  charmander: "fire", cyndaquil: "fire", torchic: "fire", chimchar: "fire", tepig: "fire", fennekin: "fire", litten: "fire", scorbunny: "fire", fuecoco: "fire",
  squirtle: "water", totodile: "water", mudkip: "water", piplup: "water", oshawott: "water", froakie: "water", popplio: "water", sobble: "water", quaxly: "water",
};

export function RunDetail() {
  const { runId } = useParams<{ runId: string }>();
  const [runs, setRuns] = useState(() => loadRuns());
  const [activeTab, setActiveTab] = useState<MainTab>("game");
  const [filter, setFilter] = useState<GameFilter>("nuzlocke");
  const [routeFilter, setRouteFilter] = useState("all");
  const [bossFilter, setBossFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorError, setEditorError] = useState("");
  const [customizations, setCustomizations] = useState(() => loadGameCustomizations());
  const t = useT();
  const language = useLanguage();
  const run = useMemo(() => runs.find((item) => item.id === runId), [runs, runId]);
  const game = run ? getCustomizedGame(run.gameSlug, run.version, customizations) : undefined;
  const editorGame = run ? getGameForEditor(run.gameSlug, customizations) : undefined;

  if (!run || !game) {
    return <div className="run-missing"><h1>{t("Run no encontrada", "Run not found")}</h1><Link to="/" className="button primary">{t("Volver al inicio", "Back home")}</Link></div>;
  }

  const teamIds = getTeamIds(run);
  const settings = getRunSettings(run);
  const allRoutes = [...game.routes, ...(run.customRoutes ?? [])];
  const allSteps: ProgressStep[] = [
    ...game.steps,
    ...(run.customRoutes ?? []).map((route): ProgressStep => ({ kind: "route", item: route })),
  ].sort((a, b) => a.item.order - b.item.order);
  const visibleSteps = allSteps.filter((step) => step.kind === "boss" || !run.hiddenRouteIds?.includes(step.item.id));
  const nextRoute = visibleSteps.find((step): step is { kind: "route"; item: Route } => {
    if (step.kind !== "route") return false;
    const encounter = run.encounters.find((item) => item.routeId === step.item.id);
    return !encounter || !encounter.status;
  })?.item;
  const dead = run.encounters.filter((encounter) => encounter.status === "dead").length;
  const available = run.encounters.filter((encounter) => isAvailableStatus(encounter.status)).length;

  function updateRun(nextRun: Run) {
    setRuns((current) => {
      const next = current.map((item) => item.id === run!.id ? { ...nextRun, updatedAt: Date.now() } : item);
      saveRuns(next);
      return next;
    });
  }

  function patchEncounter(routeId: string, patch: Partial<Encounter>) {
    const existing = run!.encounters.find((encounter) => encounter.routeId === routeId);
    if (!existing) return;
    const unavailable = patch.status && !isAvailableStatus(patch.status);
    updateRun({
      ...run!,
      encounters: run!.encounters.map((encounter) => encounter.id === existing.id ? { ...encounter, ...patch } : encounter),
      teamIds: unavailable ? teamIds.filter((id) => id !== existing.id) : teamIds,
    });
  }

  function patchEncounterById(encounterId: string, patch: Partial<Encounter>) {
    const encounter = run!.encounters.find((item) => item.id === encounterId);
    if (encounter) patchEncounter(encounter.routeId, patch);
  }

  function selectPokemon(route: Route, pokemonName: string) {
    const existing = run!.encounters.find((encounter) => encounter.routeId === route.id);
    const encounter: Encounter = {
      id: existing?.id ?? generateId(),
      routeId: route.id,
      pokemonId: 0,
      pokemonName,
      nickname: existing?.nickname,
      status: existing?.status,
      nature: existing?.nature,
      caught: existing?.caught ?? false,
      notes: existing?.notes,
      death: existing?.death,
    };
    const starterType = route.isStarter ? STARTER_TYPES[pokemonName] ?? run!.starterType : run!.starterType;
    updateRun({ ...run!, encounters: [...run!.encounters.filter((item) => item.routeId !== route.id), encounter], starterType });
  }

  function clearEncounter(routeId: string) {
    const encounter = run!.encounters.find((item) => item.routeId === routeId);
    updateRun({ ...run!, encounters: run!.encounters.filter((item) => item.routeId !== routeId), teamIds: teamIds.filter((id) => id !== encounter?.id) });
  }

  function toggleTeam(encounterId: string) {
    const encounter = run!.encounters.find((item) => item.id === encounterId);
    if (!encounter || !isAvailableStatus(encounter.status)) return;
    const included = teamIds.includes(encounterId);
    if (!included && teamIds.length >= 6) return;
    updateRun({ ...run!, teamIds: included ? teamIds.filter((id) => id !== encounterId) : [...teamIds, encounterId] });
  }

  function evolveEncounter(encounterId: string, pokemonName: string) {
    const encounter = run!.encounters.find((item) => item.id === encounterId);
    if (!encounter) return;
    const previous = getPokemonKey(encounter);
    updateRun({
      ...run!,
      encounters: run!.encounters.map((item) => item.id === encounterId ? { ...item, pokemonId: 0, pokemonName, evolvedFrom: [...(item.evolvedFrom ?? []), previous] } : item),
    });
  }

  function devolveEncounter(encounterId: string, pokemonName: string) {
    const encounter = run!.encounters.find((item) => item.id === encounterId);
    if (!encounter) return;
    // Back to the form it had before its last evolution; a pre-evolution it never had in this run
    // (caught already evolved) leaves the history as it is.
    const history = encounter.evolvedFrom ?? [];
    const evolvedFrom = history[history.length - 1] === pokemonName ? history.slice(0, -1) : history;
    updateRun({
      ...run!,
      encounters: run!.encounters.map((item) => item.id === encounterId ? { ...item, pokemonId: 0, pokemonName, evolvedFrom: evolvedFrom.length ? evolvedFrom : undefined } : item),
    });
  }

  function toggleBoss(bossId: string) {
    const defeated = run!.defeatedBosses.includes(bossId);
    updateRun({ ...run!, defeatedBosses: defeated ? run!.defeatedBosses.filter((id) => id !== bossId) : [...run!.defeatedBosses, bossId] });
  }

  function addCustomRoute(afterOrder: number) {
    const name = window.prompt(t("Nombre de la nueva ubicación", "Name of the new location"));
    if (!name?.trim()) return;
    const route: Route = { id: `custom-${generateId()}`, name: name.trim(), order: afterOrder + 0.5, encounters: t("Ubicación personalizada", "Custom location"), options: [], custom: true };
    updateRun({ ...run!, customRoutes: [...(run!.customRoutes ?? []), route] });
  }

  function hideRoute(route: Route) {
    if (route.custom) {
      const encounter = run!.encounters.find((item) => item.routeId === route.id);
      updateRun({ ...run!, customRoutes: (run!.customRoutes ?? []).filter((item) => item.id !== route.id), encounters: run!.encounters.filter((item) => item.routeId !== route.id), teamIds: teamIds.filter((id) => id !== encounter?.id) });
      return;
    }
    updateRun({ ...run!, hiddenRouteIds: [...new Set([...(run!.hiddenRouteIds ?? []), route.id])] });
  }

  function updateSettings(patch: Partial<RunSettings>) {
    updateRun({ ...run!, settings: { ...settings, ...patch } });
  }

  function saveJourney(steps: ProgressStep[]) {
    const next = { ...customizations, [run!.gameSlug]: { steps } };
    if (!saveGameCustomizations(next)) {
      setEditorError(t("No se pudieron guardar los cambios. Prueba con imágenes más pequeñas o libera espacio del navegador.", "The changes couldn't be saved. Try smaller pictures or free some browser storage."));
      return;
    }
    setCustomizations(next);
    setEditorError("");
    setEditorOpen(false);
  }

  function resetJourney() {
    const next = { ...customizations };
    delete next[run!.gameSlug];
    if (!saveGameCustomizations(next)) {
      setEditorError(t("No se pudo restaurar el recorrido. Inténtalo de nuevo.", "The journey couldn't be restored. Try again."));
      return;
    }
    setCustomizations(next);
    setEditorError("");
    setEditorOpen(false);
  }

  function locateRoute(routeId: string) {
    setActiveTab("game");
    setFilter("nuzlocke");
    setSearch("");
    window.setTimeout(() => document.getElementById(`location-${routeId}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 50);
  }

  // Places, Pokémon and bosses match in Spanish or English.
  const normalizedSearch = normalize(search);
  const filteredSteps = visibleSteps.filter((step) => {
    if (filter === "routes" && step.kind !== "route") return false;
    if (filter === "bosses" && step.kind !== "boss") return false;
    if (filter === "upcoming" && nextRoute && step.item.order < nextRoute.order) return false;
    if (step.kind === "boss" && filter === "bosses" && bossFilter !== "all" && step.item.type !== bossFilter) return false;
    if (step.kind === "route" && filter === "routes" && routeFilter !== "all") {
      const encounter = run.encounters.find((item) => item.routeId === step.item.id);
      if (routeFilter === "planned" && (!encounter || encounter.status)) return false;
      if (routeFilter === "missed" && encounter?.status !== "missed") return false;
      if (routeFilter === "upcoming" && nextRoute && step.item.order < nextRoute.order) return false;
    }
    if (!normalizedSearch) return true;
    if (step.kind === "boss") {
      const team = step.item.team.map((member) => pokemonSearchText(member.pokemonName ?? "")).join(" ");
      return `${normalize(step.item.name)} ${placeSearchText(step.item.location)} ${team}`.includes(normalizedSearch);
    }
    const encounter = run.encounters.find((item) => item.routeId === step.item.id);
    const pokemon = encounter?.pokemonName ? pokemonSearchText(encounter.pokemonName) : "";
    return `${placeSearchText(step.item.name)} ${pokemon} ${normalize(encounter?.nickname ?? "")}`.includes(normalizedSearch);
  });

  return (
    <div className="run-shell">
      <header className="run-topbar">
        <Link to="/" className="run-identity" title={t("Cargar y gestionar runs", "Load and manage runs")}>
          <img src={game.logoUrl} alt={game.name} />
          <span><strong>{run.name}</strong><small>{game.name}</small></span>
        </Link>
        <Link to="/" className="save-button" aria-label={t("Cargar y gestionar runs", "Load and manage runs")} title={t("Cargar y gestionar runs", "Load and manage runs")}>▤</Link>
        <TeamBar encounters={run.encounters} teamIds={teamIds} onClear={() => updateRun({ ...run, teamIds: [] })} onAdd={() => setActiveTab("box")} onRemove={toggleTeam} onLocate={locateRoute} />
        <LanguageSelect />
        <ThemeToggle />
        <nav className="run-main-tabs" aria-label={t("Gestión de la run", "Run management")}>
          <button type="button" className={activeTab === "game" ? "active" : ""} onClick={() => setActiveTab("game")}>{t("Juego", "Game")}</button>
          <button type="button" className={activeTab === "box" ? "active" : ""} onClick={() => setActiveTab("box")}>Box <span>{available}</span></button>
          <button type="button" className={activeTab === "grave" ? "active" : ""} onClick={() => setActiveTab("grave")}>{t("Cementerio", "Grave")} <span>{dead}</span></button>
        </nav>
      </header>

      <main className="tracker-main">
        {activeTab === "game" && (
          <>
            <div className="game-controls">
              <div className="game-filters">
                {filter === "nuzlocke" && nextRoute && <button type="button" className="continue-button" onClick={() => locateRoute(nextRoute.id)}>{t("Continuar en", "Continue at")} {nextRoute.isStarter ? t("Inicial", "Starter") : placeName(nextRoute.name, language)} <span>→</span></button>}
                <div className="filter-tabs" role="tablist" aria-label={t("Filtrar recorrido", "Filter the journey")}>
                  {([{ id: "nuzlocke", label: "Nuzlocke" }, { id: "routes", label: t("Rutas", "Routes") }, { id: "bosses", label: t("Jefes", "Bosses") }, { id: "upcoming", label: t("Próximos", "Upcoming") }] as const).map((tab) => <button key={tab.id} type="button" role="tab" aria-selected={filter === tab.id} className={filter === tab.id ? "active" : ""} onClick={() => setFilter(tab.id)}>{tab.label}</button>)}
                </div>
                {filter === "routes" && <div className="subfilters">{["all", "upcoming", "planned", "missed"].map((value) => <button type="button" key={value} className={routeFilter === value ? "active" : ""} onClick={() => setRouteFilter(value)}>{{ all: t("Todas", "All"), upcoming: t("Próximas", "Upcoming"), planned: t("Planificadas", "Planned"), missed: t("Perdidas", "Missed") }[value]}</button>)}</div>}
                {filter === "bosses" && <div className="subfilters">{[{ value: "all", label: t("Todos", "All") }, { value: "gym", label: t("Gimnasios", "Gyms") }, { value: "elite-four", label: t("Alto Mando", "Elite Four") }, { value: "rival", label: t("Rivales", "Rivals") }, { value: "evil-team", label: t("Equipo villano", "Villain team") }, { value: "titan", label: t("Titanes", "Titans") }].map((item) => <button type="button" key={item.value} className={bossFilter === item.value ? "active" : ""} onClick={() => setBossFilter(item.value)}>{item.label}</button>)}</div>}
              </div>
              <div className="game-tools">
                <VersionSelect game={game} value={run.version} onChange={(version) => updateRun({ ...run, version })} />
                <button type="button" className="settings-button" aria-label={t("Editar recorrido", "Edit the journey")} title={t("Editar rutas, combates y sprites", "Edit routes, battles and sprites")} onClick={() => { setEditorError(""); setEditorOpen(true); }}>{t("EDITAR", "EDIT")}</button>
                <button type="button" className="settings-button" aria-label={t("Abrir ajustes", "Open settings")} title={t("Ajustes", "Settings")} onClick={() => setSettingsOpen(true)}>{t("AJUSTES", "SETTINGS")}</button>
                <input type="search" aria-label={t("Buscar en el recorrido", "Search the journey")} placeholder={t("Buscar…", "Search…")} value={search} onChange={(event) => setSearch(event.target.value)} />
              </div>
            </div>

            <div className="run-summary"><span>{t(`${available} disponibles`, `${available} available`)}</span><span>{t(`${dead} caídos`, `${dead} fainted`)}</span><span>{t(`${run.defeatedBosses.length}/${game.bosses.length} jefes`, `${run.defeatedBosses.length}/${game.bosses.length} bosses`)}</span></div>

            {!game.dataAvailable && <div className="data-notice"><strong>{t("Guía no disponible en nuzlocke.data para este juego.", "nuzlocke.data has no guide for this game.")}</strong><p>{t("No se han inventado rutas ni equipos. Puedes añadir ubicaciones personalizadas.", "No routes or teams were made up. You can add custom locations.")}</p><button type="button" className="button primary" onClick={() => addCustomRoute(0)}>{t("Añadir ubicación", "Add a location")}</button></div>}
            {game.dataAvailable && filteredSteps.length === 0 && <div className="empty-state"><p>{t("No hay ubicaciones ni jefes que coincidan con estos filtros.", "No locations or bosses match these filters.")}</p></div>}

            <div className="journey-list">
              {filteredSteps.map((step) => {
                if (step.kind === "boss") return <BossRow key={step.item.id} boss={step.item} defeated={run.defeatedBosses.includes(step.item.id)} showLevelCap={settings.levelCaps} starterType={run.starterType} teamIndex={run.bossTeams?.[step.item.id] ?? 0} onSelectTeam={(index) => updateRun({ ...run, bossTeams: { ...run.bossTeams, [step.item.id]: index } })} onToggleDefeated={() => toggleBoss(step.item.id)} />;
                const route = step.item;
                const encounter = run.encounters.find((item) => item.routeId === route.id);
                const pokemon = encounter ? getPokemonKey(encounter) : undefined;
                const dupe = Boolean(encounter && run.rules.dupesClause && run.encounters.some((item) => item.id !== encounter.id && getPokemonKey(item) === pokemon));
                return <EncounterRow key={route.id} route={route} ownPokemon={game.ownPokemon} encounter={encounter} inTeam={encounter ? teamIds.includes(encounter.id) : false} teamFull={teamIds.length >= 6} dupe={dupe} settings={settings} starterType={run.starterType} onSelect={(pokemonName) => selectPokemon(route, pokemonName)} onEvolve={(pokemonName) => encounter && evolveEncounter(encounter.id, pokemonName)} onDevolve={(pokemonName) => encounter && devolveEncounter(encounter.id, pokemonName)} onPatch={(patch) => patchEncounter(route.id, patch)} onToggleTeam={() => encounter && toggleTeam(encounter.id)} onClear={() => clearEncounter(route.id)} onAddRoute={() => addCustomRoute(route.order)} onHide={() => hideRoute(route)} onStarterType={(starterType) => updateRun({ ...run, starterType })} />;
              })}
            </div>
          </>
        )}

        {activeTab === "box" && <BoxView encounters={run.encounters} routes={allRoutes} teamIds={teamIds} onPatch={patchEncounterById} onToggleTeam={toggleTeam} onEvolve={evolveEncounter} onDevolve={devolveEncounter} />}
        {activeTab === "grave" && <GraveView encounters={run.encounters} routes={allRoutes} onRevive={(id) => patchEncounterById(id, { status: "alive", caught: true })} onEdit={(id, previous) => { const notes = window.prompt(t("Epitafio", "Epitaph"), previous); if (notes !== null) patchEncounterById(id, { death: { notes } }); }} />}
      </main>

      <footer className="run-footer">{game.fangame ? <>{t("Rutas y equipos", "Routes and teams")}: <a href="https://cacosdex.web.app" target="_blank" rel="noreferrer">cacosdex</a> ({game.name})</> : <>{t("Rutas y equipos", "Routes and teams")}: <a href="https://github.com/domtronn/nuzlocke.data" target="_blank" rel="noreferrer">nuzlocke.data</a></>} · Sprites: Pokémon Showdown, PokéAPI {t("y", "and")} Kyledove</footer>

      {settingsOpen && (
        <div className="modal-backdrop" onClick={() => setSettingsOpen(false)}>
          <div className="modal settings-modal" onClick={(event) => event.stopPropagation()}>
            <div className="modal-header"><h2>{t("Ajustes de la run", "Run settings")}</h2><button type="button" className="icon-action" aria-label={t("Cerrar ajustes", "Close settings")} onClick={() => setSettingsOpen(false)}>×</button></div>
            <div className="modal-body">
              <label>{t("Nombre de la run", "Run name")}<input value={run.name} onChange={(event) => updateRun({ ...run, name: event.target.value })} /></label>
              <label className="checkbox"><input type="checkbox" checked={settings.nicknames} onChange={(event) => updateSettings({ nicknames: event.target.checked })} /> {t("Mostrar apodos en el recorrido", "Show nicknames in the journey")}</label>
              <label className="checkbox"><input type="checkbox" checked={settings.levelCaps} onChange={(event) => updateSettings({ levelCaps: event.target.checked })} /> {t("Mostrar level caps", "Show level caps")}</label>
              <label className="checkbox"><input type="checkbox" checked={settings.suggestions} onChange={(event) => updateSettings({ suggestions: event.target.checked })} /> {t("Sugerir encuentros de cada ruta", "Suggest each route's encounters")}</label>
              <button type="button" className="button" disabled={!run.hiddenRouteIds?.length} onClick={() => updateRun({ ...run, hiddenRouteIds: [] })}>{t("Restaurar ubicaciones ocultas", "Restore hidden locations")} ({run.hiddenRouteIds?.length ?? 0})</button>
            </div>
          </div>
        </div>
      )}

      {editorOpen && editorGame && (
        <JourneyEditor
          game={editorGame}
          error={editorError}
          onClose={() => { setEditorOpen(false); setEditorError(""); }}
          onSave={saveJourney}
          onReset={resetJourney}
        />
      )}
    </div>
  );
}
