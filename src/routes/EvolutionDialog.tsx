import { useEffect, useState } from "react";
import { fetchEvolutionOptions, fetchPreEvolution } from "../data/pokeapi";
import { useLanguage, useT } from "../lib/language";
import { pokemonName } from "../lib/names";
import { PokemonSprite } from "../ui/PokemonSprite";

interface EvolutionDialogProps {
  pokemon: string;
  nickname?: string;
  mode: "evolve" | "devolve";
  /** For devolving: the form it had before its last evolution in this run, if known. */
  previous?: string;
  onConfirm: (target: string) => void;
  onClose: () => void;
}

// Asks before evolving or devolving a Pokémon, showing what it turns into.
export function EvolutionDialog({ pokemon, nickname, mode, previous, onConfirm, onClose }: EvolutionDialogProps) {
  const t = useT();
  const language = useLanguage();
  const [options, setOptions] = useState<string[] | null>(previous ? [previous] : null);
  const [choice, setChoice] = useState<string | undefined>(previous);
  const evolving = mode === "evolve";

  useEffect(() => {
    if (previous) return;
    let live = true;
    const load = evolving ? fetchEvolutionOptions(pokemon) : fetchPreEvolution(pokemon).then((name) => (name ? [name] : []));
    load.then((found) => {
      if (!live) return;
      setOptions(found);
      setChoice(found[0]);
    });
    return () => {
      live = false;
    };
  }, [pokemon, evolving, previous]);

  useEffect(() => {
    const close = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [onClose]);

  const name = nickname || pokemonName(pokemon, language);
  const title = evolving ? t(`¿Hacer evolucionar a ${name}?`, `Evolve ${name}?`) : t(`¿Devolver a ${name} a su forma anterior?`, `Turn ${name} back?`);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal evolution-modal" role="dialog" aria-modal="true" aria-label={title} onClick={(event) => event.stopPropagation()}>
        <h2>{title}</h2>
        {options === null && <p className="evolution-note">{t("Buscando…", "Looking it up…")}</p>}
        {options?.length === 0 && (
          <p className="evolution-note">
            {evolving
              ? t(`${pokemonName(pokemon, language)} no evoluciona.`, `${pokemonName(pokemon, language)} doesn't evolve.`)
              : t(`${pokemonName(pokemon, language)} no tiene preevolución.`, `${pokemonName(pokemon, language)} has no pre-evolution.`)}
          </p>
        )}
        {options && options.length > 0 && (
          <>
            <div className={`evolution-preview ${evolving ? "" : "devolve"}`}>
              <figure className="evolution-from">
                <PokemonSprite pokemon={pokemon} />
                <figcaption>{pokemonName(pokemon, language)}</figcaption>
              </figure>
              <span className="evolution-arrow" aria-hidden="true">{evolving ? "▶" : "◀"}</span>
              <div className="evolution-targets" role="radiogroup" aria-label={evolving ? t("Evoluciona a", "Evolves into") : t("Vuelve a", "Goes back to")}>
                {options.map((option) => (
                  <button
                    key={option}
                    type="button"
                    role="radio"
                    aria-checked={choice === option}
                    className={`evolution-target ${choice === option ? "selected" : ""}`}
                    onClick={() => setChoice(option)}
                  >
                    <PokemonSprite pokemon={option} />
                    <span>{pokemonName(option, language)}</span>
                  </button>
                ))}
              </div>
            </div>
            {options.length > 1 && <p className="evolution-note">{t("Tiene varias evoluciones: elige la que salió.", "It has several evolutions: pick the one you got.")}</p>}
            {!evolving && <p className="evolution-note">{t("Se queda con su apodo, estado y naturaleza.", "It keeps its nickname, status and nature.")}</p>}
          </>
        )}
        <div className="evolution-actions">
          <button type="button" className="button" onClick={onClose}>{t("Cancelar", "Cancel")}</button>
          <button type="button" className="button primary" disabled={!choice} onClick={() => choice && onConfirm(choice)}>
            {evolving ? t("Evolucionar", "Evolve") : t("Devolucionar", "Devolve")}
          </button>
        </div>
      </div>
    </div>
  );
}
