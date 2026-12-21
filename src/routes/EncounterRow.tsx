import { useState } from "react";
import { getPokemonKey } from "../data/pokeapi";
import { NATURES, natureName, statName } from "../data/natures";
import { isAvailableStatus, STATUS_LABELS, statusLabel } from "../data/statuses";
import { useLanguage, useT } from "../lib/language";
import { placeName, pokemonName } from "../lib/names";
import type { Encounter, PokemonStatus, Route, RunSettings } from "../data/types";
import { EvolutionDialog } from "./EvolutionDialog";
import { PokemonCombobox } from "./PokemonCombobox";

interface EncounterRowProps {
  route: Route;
  /** Pokémon only this game has (fangames), for the search. */
  ownPokemon?: string[];
  encounter?: Encounter;
  inTeam: boolean;
  teamFull: boolean;
  dupe: boolean;
  settings: RunSettings;
  starterType?: "fire" | "water" | "grass";
  onSelect: (pokemon: string) => void;
  onEvolve: (pokemon: string) => void;
  onDevolve: (pokemon: string) => void;
  onPatch: (patch: Partial<Encounter>) => void;
  onToggleTeam: () => void;
  onClear: () => void;
  onAddRoute: () => void;
  onHide: () => void;
  onStarterType: (type: "fire" | "water" | "grass") => void;
}

export function EncounterRow({
  route,
  ownPokemon,
  encounter,
  inTeam,
  teamFull,
  dupe,
  settings,
  starterType,
  onSelect,
  onEvolve,
  onDevolve,
  onPatch,
  onToggleTeam,
  onClear,
  onAddRoute,
  onHide,
  onStarterType,
}: EncounterRowProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const t = useT();
  const language = useLanguage();
  const name = placeName(route.name, language);
  const [dialog, setDialog] = useState<"evolve" | "devolve" | null>(null);
  const pokemon = encounter ? getPokemonKey(encounter) : undefined;
  const available = isAvailableStatus(encounter?.status);

  return (
    <div className={`encounter-line ${encounter?.status ?? "empty"} ${settings.nicknames ? "" : "no-nickname"}`} id={`location-${route.id}`}>
      <div className="location-label">
        {route.isStarter && (
          <span className="starter-types" aria-label={t("Tipo del inicial", "Starter type")}>
            {(["fire", "water", "grass"] as const).map((type) => (
              <button key={type} type="button" className={`${type} ${starterType === type ? "selected" : ""}`} title={type} aria-label={`Starter ${type}`} onClick={() => onStarterType(type)} />
            ))}
          </span>
        )}
        <span title={(route.options ?? []).map((option) => pokemonName(String(option), language)).join(", ") || route.encounters}>{route.isStarter ? t("Inicial", "Starter") : name}{route.isStarter ? "*" : ""}</span>
        {dupe && <small className="dupe-label">DUPE</small>}
      </div>

      <PokemonCombobox route={route} ownPokemon={ownPokemon} value={pokemon} suggestions={settings.suggestions} onSelect={onSelect} />

      {settings.nicknames && (
        <input
          className="inline-input nickname-input"
          aria-label={`${name}: ${t("apodo", "nickname")}`}
          placeholder={t("Apodo", "Nickname")}
          value={encounter?.nickname ?? ""}
          disabled={!encounter}
          onChange={(event) => onPatch({ nickname: event.target.value || undefined })}
        />
      )}

      <div className="select-wrap status-select">
        <select
          aria-label={`${name}: ${t("estado", "status")}`}
          value={encounter?.status ?? ""}
          disabled={!encounter}
          onChange={(event) => onPatch({ status: (event.target.value || undefined) as PokemonStatus | undefined, caught: event.target.value !== "" })}
        >
          <option value="">{t("Estado", "Status")}</option>
          {(Object.keys(STATUS_LABELS) as PokemonStatus[]).map((status) => <option key={status} value={status}>{statusLabel(status, language)}</option>)}
        </select>
      </div>

      <div className="select-wrap nature-select">
        <select aria-label={`${name}: ${t("naturaleza", "nature")}`} value={encounter?.nature ?? ""} disabled={!encounter} onChange={(event) => onPatch({ nature: event.target.value || undefined })}>
          <option value="">{t("Naturaleza", "Nature")}</option>
          {NATURES.map((nature) => <option key={nature.name} value={nature.name}>{natureName(nature.name, language)}{nature.up ? ` (+${statName(nature.up, language)} / -${statName(nature.down ?? "", language)})` : ""}</option>)}
        </select>
      </div>

      <div className="encounter-actions">
        {encounter && !encounter.status && <button type="button" className="icon-action capture-action" data-tip={t("Marcar atrapado", "Mark as caught")} aria-label={t("Marcar atrapado", "Mark as caught")} onClick={() => onPatch({ status: "alive", caught: true })}><span className="mini-pokeball" /></button>}
        {encounter && encounter.status !== "dead" && encounter.status !== "missed" && <button type="button" className="icon-action faint-action" data-tip={t("Marcar muerto (debilitado)", "Mark as fainted")} aria-label={t("Marcar muerto", "Mark as fainted")} onClick={() => onPatch({ status: "dead", caught: false })}><SkullIcon /></button>}
        {encounter && (!encounter.status || available) && <button type="button" className="icon-action evolve-action" data-tip={t("Evolucionar", "Evolve")} aria-label={t("Evolucionar", "Evolve")} onClick={() => setDialog("evolve")}>EVO</button>}
        {encounter && available && (!teamFull || inTeam) && <button type="button" className={`icon-action team-action ${inTeam ? "selected" : ""}`} data-tip={inTeam ? t("Quitar del equipo", "Remove from the team") : t("Añadir al equipo", "Add to the team")} aria-label={inTeam ? t("Quitar del equipo", "Remove from the team") : t("Añadir al equipo", "Add to the team")} onClick={onToggleTeam}><span className="mini-pokeball" /><b>{inTeam ? "−" : "+"}</b></button>}
        <div className="context-menu-wrap">
          <button type="button" className="icon-action menu-action" data-tip={t("Más opciones", "More options")} aria-label={t(`Opciones de ${name}`, `${name} options`)} aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)}>⋮</button>
          {menuOpen && (
            <div className="context-menu">
              <strong>{name}</strong>
              <button type="button" onClick={() => { onAddRoute(); setMenuOpen(false); }}>{t("+ Añadir ubicación", "+ Add a location")}</button>
              <button type="button" disabled={!encounter} onClick={() => { setDialog("devolve"); setMenuOpen(false); }}>{t("Devolucionar", "Devolve")}</button>
              <button type="button" disabled={!encounter} onClick={() => { onClear(); setMenuOpen(false); }}>{t("Limpiar encuentro", "Clear the encounter")}</button>
              {!route.isStarter && <button type="button" onClick={() => { onHide(); setMenuOpen(false); }}>{route.custom ? t("Eliminar ubicación", "Delete the location") : t("Ocultar ubicación", "Hide the location")}</button>}
            </div>
          )}
        </div>
      </div>

      {dialog && pokemon && (
        <EvolutionDialog
          pokemon={pokemon}
          nickname={encounter?.nickname}
          mode={dialog}
          previous={dialog === "devolve" ? encounter?.evolvedFrom?.[encounter.evolvedFrom.length - 1] : undefined}
          onConfirm={(target) => {
            if (dialog === "evolve") onEvolve(target);
            else onDevolve(target);
            setDialog(null);
          }}
          onClose={() => setDialog(null)}
        />
      )}
    </div>
  );
}

// A pixel skull: fainted.
function SkullIcon() {
  return (
    <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true" shapeRendering="crispEdges">
      <path
        fill="currentColor"
        fillRule="evenodd"
        d="M4 1h8v1h2v2h1v6h-1v2h-2v3H4v-3H2v-2H1V4h1V2h2zM4 6h3v3H4zM9 6h3v3H9zM7 9h2v2H7zM6 13h1v2H6zM9 13h1v2H9z"
      />
    </svg>
  );
}
