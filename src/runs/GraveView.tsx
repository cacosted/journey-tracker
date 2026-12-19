import { getPokemonKey } from "../data/pokeapi";
import { useLanguage, useT } from "../lib/language";
import { placeName, pokemonName } from "../lib/names";
import type { Encounter, Route } from "../data/types";
import { PokemonSprite } from "../ui/PokemonSprite";

interface GraveViewProps {
  encounters: Encounter[];
  routes: Route[];
  onRevive: (encounterId: string) => void;
  onEdit: (encounterId: string, notes: string) => void;
}

export function GraveView({ encounters, routes, onRevive, onEdit }: GraveViewProps) {
  const t = useT();
  const language = useLanguage();
  const dead = encounters.filter((encounter) => encounter.status === "dead");
  if (dead.length === 0) return <div className="empty-state grave-empty"><h2>{t("Cementerio vacío", "The grave is empty")}</h2><p>{t("Ningún Pokémon ha caído. ¡Enhorabuena!", "No Pokémon has fainted. Well done!")}</p></div>;
  return (
    <div className="grave-grid">
      {dead.map((encounter) => {
        const pokemon = getPokemonKey(encounter);
        const route = routes.find((item) => item.id === encounter.routeId);
        return (
          <article className="grave-card" key={encounter.id}>
            <div className="tombstone"><span>RIP</span><PokemonSprite pokemon={pokemon} /></div>
            <h2>{encounter.nickname || pokemonName(pokemon, language)}</h2>
            {encounter.nickname && <p>{pokemonName(pokemon, language)}</p>}
            <p>{t("Cayó en", "Fainted at")} {encounter.death?.location || (route && placeName(route.name, language)) || t("un lugar desconocido", "an unknown place")}</p>
            {encounter.death?.opponent && <p>{t("Contra", "Against")} {encounter.death.opponent}</p>}
            {encounter.death?.notes && <blockquote>{encounter.death.notes}</blockquote>}
            <div className="grave-actions">
              <button type="button" className="button small" onClick={() => onEdit(encounter.id, encounter.death?.notes ?? "")}>{t("Editar epitafio", "Edit epitaph")}</button>
              <button type="button" className="button small" onClick={() => onRevive(encounter.id)}>{t("Revivir", "Revive")}</button>
            </div>
          </article>
        );
      })}
    </div>
  );
}
