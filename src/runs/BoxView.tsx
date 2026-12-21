import { useState } from "react";
import { getPokemonKey } from "../data/pokeapi";
import { natureName } from "../data/natures";
import { useLanguage, useT } from "../lib/language";
import { normalize, placeName, placeSearchText, pokemonName, pokemonSearchText } from "../lib/names";
import { isAvailableStatus } from "../data/statuses";
import type { Encounter, Route } from "../data/types";
import { EvolutionDialog } from "../routes/EvolutionDialog";
import { PokemonSprite } from "../ui/PokemonSprite";

interface BoxViewProps {
  encounters: Encounter[];
  routes: Route[];
  teamIds: string[];
  onPatch: (encounterId: string, patch: Partial<Encounter>) => void;
  onToggleTeam: (encounterId: string) => void;
  onEvolve: (encounterId: string, pokemon: string) => void;
  onDevolve: (encounterId: string, pokemon: string) => void;
}

export function BoxView({ encounters, routes, teamIds, onPatch, onToggleTeam, onEvolve, onDevolve }: BoxViewProps) {
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("caught");
  const [minimal, setMinimal] = useState(false);
  const t = useT();
  const available = encounters.filter((encounter) => isAvailableStatus(encounter.status));
  const filtered = available.filter((encounter) => {
    const route = routes.find((item) => item.id === encounter.routeId);
    // Spanish or English names alike.
    const text = `${pokemonSearchText(getPokemonKey(encounter))} ${normalize(encounter.nickname ?? "")} ${route ? placeSearchText(route.name) : ""}`;
    return text.includes(normalize(search));
  });
  const sorted = [...filtered].sort((a, b) => {
    if (sort === "name") return getPokemonKey(a).localeCompare(getPokemonKey(b));
    if (sort === "location") return (routes.find((route) => route.id === a.routeId)?.order ?? 0) - (routes.find((route) => route.id === b.routeId)?.order ?? 0);
    if (sort === "nature") return (a.nature ?? "").localeCompare(b.nature ?? "");
    return 0;
  });

  return (
    <section className="box-view">
      <div className="box-toolbar">
        <div><span className="eyebrow">{t("POKÉMON DISPONIBLES", "AVAILABLE POKÉMON")}</span><strong>{available.length}</strong></div>
        <input className="inline-input" type="search" placeholder={t("Buscar en Box", "Search the Box")} aria-label={t("Buscar en Box", "Search the Box")} value={search} onChange={(event) => setSearch(event.target.value)} />
        <select aria-label={t("Ordenar Box", "Sort the Box")} value={sort} onChange={(event) => setSort(event.target.value)}>
          <option value="caught">{t("Orden de captura", "Order caught")}</option>
          <option value="location">{t("Ubicación", "Location")}</option>
          <option value="name">{t("Nombre", "Name")}</option>
          <option value="nature">{t("Naturaleza", "Nature")}</option>
        </select>
        <button type="button" className={`button small ${minimal ? "primary" : ""}`} onClick={() => setMinimal((value) => !value)}>{minimal ? t("Mostrar detalles", "Show details") : t("Ocultar detalles", "Hide details")}</button>
      </div>
      {sorted.length === 0 ? <div className="empty-state"><p>{available.length ? t("No hay Pokémon que coincidan con la búsqueda.", "No Pokémon match the search.") : t("Tu Box está vacía. Registra y marca un encuentro como atrapado.", "Your Box is empty. Log an encounter and mark it as caught.")}</p></div> : (
        <div className={`box-grid ${minimal ? "minimal" : ""}`}>
          {sorted.map((encounter) => (
            <BoxCard key={encounter.id} encounter={encounter} route={routes.find((route) => route.id === encounter.routeId)} inTeam={teamIds.includes(encounter.id)} teamFull={teamIds.length >= 6} minimal={minimal} onPatch={(patch) => onPatch(encounter.id, patch)} onToggleTeam={() => onToggleTeam(encounter.id)} onEvolve={(pokemon) => onEvolve(encounter.id, pokemon)} onDevolve={(pokemon) => onDevolve(encounter.id, pokemon)} />
          ))}
        </div>
      )}
    </section>
  );
}

function BoxCard({ encounter, route, inTeam, teamFull, minimal, onPatch, onToggleTeam, onEvolve, onDevolve }: {
  encounter: Encounter;
  route?: Route;
  inTeam: boolean;
  teamFull: boolean;
  minimal: boolean;
  onPatch: (patch: Partial<Encounter>) => void;
  onToggleTeam: () => void;
  onEvolve: (pokemon: string) => void;
  onDevolve: (pokemon: string) => void;
}) {
  const pokemon = getPokemonKey(encounter);
  const t = useT();
  const language = useLanguage();
  const [dialog, setDialog] = useState<"evolve" | "devolve" | null>(null);

  return (
    <article className={`box-card ${inTeam ? "in-team" : ""}`}>
      <div className="box-card-ribbon">{inTeam ? t("EQUIPO", "TEAM") : "BOX"}</div>
      <PokemonSprite pokemon={pokemon} />
      <h2>{encounter.nickname || pokemonName(pokemon, language)}</h2>
      {encounter.nickname && <p className="box-species">{pokemonName(pokemon, language)}</p>}
      {!minimal && <><p className="box-nature">{encounter.nature ? natureName(encounter.nature, language) : t("Sin naturaleza", "No nature")}</p><p className="box-location">{route ? placeName(route.name, language) : t("Ubicación desconocida", "Unknown location")}</p></>}
      <div className="box-actions">
        <button type="button" className={`button tiny ${inTeam ? "primary" : ""}`} disabled={!inTeam && teamFull} onClick={onToggleTeam}>{inTeam ? t("Quitar", "Remove") : t("Al equipo", "To the team")}</button>
        <button type="button" className="button tiny" onClick={() => setDialog("evolve")}>{t("Evolucionar", "Evolve")}</button>
        {encounter.evolvedFrom?.length ? <button type="button" className="button tiny" onClick={() => setDialog("devolve")}>{t("Devolucionar", "Devolve")}</button> : null}
        <button type="button" className="button tiny danger" onClick={() => onPatch({ status: "dead", caught: false })}>{t("Muerto", "Fainted")}</button>
        <button type="button" className="button tiny" onClick={() => onPatch({ status: "released", caught: false })}>{t("Liberar", "Release")}</button>
      </div>
      {dialog && (
        <EvolutionDialog
          pokemon={pokemon}
          nickname={encounter.nickname}
          mode={dialog}
          previous={dialog === "devolve" ? encounter.evolvedFrom?.[encounter.evolvedFrom.length - 1] : undefined}
          onConfirm={(target) => {
            if (dialog === "evolve") onEvolve(target);
            else onDevolve(target);
            setDialog(null);
          }}
          onClose={() => setDialog(null)}
        />
      )}
    </article>
  );
}
