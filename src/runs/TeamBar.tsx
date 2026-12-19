import { useLanguage, useT } from "../lib/language";
import { pokemonName } from "../lib/names";
import { getPokemonKey } from "../data/pokeapi";
import type { Encounter } from "../data/types";
import { PokemonSprite } from "../ui/PokemonSprite";

interface TeamBarProps {
  encounters: Encounter[];
  teamIds: string[];
  onClear: () => void;
  onAdd: () => void;
  onRemove: (encounterId: string) => void;
  onLocate: (routeId: string) => void;
}

export function TeamBar({ encounters, teamIds, onClear, onAdd, onRemove, onLocate }: TeamBarProps) {
  const t = useT();
  const language = useLanguage();
  const team = teamIds.map((id) => encounters.find((encounter) => encounter.id === id)).filter((encounter): encounter is Encounter => Boolean(encounter)).slice(0, 6);
  return (
    <div className="team-bar" aria-label={t("Equipo actual", "Current team")}>
      <div className="team-slots">
        {Array.from({ length: 6 }, (_, index) => {
          const encounter = team[index];
          if (!encounter) return <button key={index} type="button" className="team-slot empty" title={t("Añadir Pokémon desde Box", "Add a Pokémon from the Box")} aria-label={t(`Añadir Pokémon en la posición ${index + 1}`, `Add a Pokémon in slot ${index + 1}`)} onClick={onAdd}><span className="pixel-pokeball" /></button>;
          const pokemon = getPokemonKey(encounter);
          return (
            <div className="team-slot filled" key={encounter.id}>
              <button type="button" className="team-locate" title={encounter.nickname ?? pokemonName(pokemon, language)} onClick={() => onLocate(encounter.routeId)}><PokemonSprite pokemon={pokemon} /></button>
              <button type="button" className="team-remove" aria-label={t(`Quitar a ${encounter.nickname ?? pokemonName(pokemon, language)} del equipo`, `Remove ${encounter.nickname ?? pokemonName(pokemon, language)} from the team`)} onClick={() => onRemove(encounter.id)}>×</button>
            </div>
          );
        })}
      </div>
      <button type="button" className="clear-team" disabled={team.length === 0} title={t("Vaciar equipo", "Clear the team")} aria-label={t("Vaciar equipo", "Clear the team")} onClick={onClear}>×</button>
      <span className="team-count">{team.length}/6</span>
    </div>
  );
}
