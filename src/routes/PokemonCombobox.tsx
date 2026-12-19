import { useEffect, useMemo, useRef, useState } from "react";
import { searchPokemonNames } from "../data/pokeapi";
import { useLanguage, useT } from "../lib/language";
import { normalize, placeName, pokemonName } from "../lib/names";
import type { Route } from "../data/types";
import { PokemonSprite } from "../ui/PokemonSprite";

interface PokemonComboboxProps {
  route: Route;
  ownPokemon?: string[];
  value?: string;
  suggestions: boolean;
  onSelect: (pokemon: string) => void;
}

export function PokemonCombobox({ route, ownPokemon, value, suggestions, onSelect }: PokemonComboboxProps) {
  const t = useT();
  const language = useLanguage();
  const [query, setQuery] = useState(value ? pokemonName(value, language) : "");
  const [open, setOpen] = useState(false);
  const [results, setResults] = useState<string[]>([]);
  const rootRef = useRef<HTMLDivElement>(null);
  const searching = query.trim().length > 0 && normalize(query) !== normalize(value ? pokemonName(value, language) : "");

  useEffect(() => {
    setQuery(value ? pokemonName(value, language) : "");
  }, [value, language]);

  useEffect(() => {
    if (!open || !searching) {
      setResults([]);
      return;
    }
    let cancelled = false;
    const timeout = window.setTimeout(() => {
      searchPokemonNames(query, ownPokemon).then((names) => {
        if (!cancelled) setResults(names);
      }).catch(() => {
        if (!cancelled) setResults([]);
      });
    }, 160);
    return () => {
      cancelled = true;
      window.clearTimeout(timeout);
    };
  }, [open, query, searching, ownPokemon]);

  useEffect(() => {
    function close(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const options = useMemo(() => {
    if (searching) return results;
    if (!suggestions) return [];
    return (route.options ?? []).filter((option): option is string => typeof option === "string");
  }, [results, route.options, searching, suggestions]);

  function select(pokemon: string) {
    onSelect(pokemon);
    setQuery(pokemonName(pokemon, language));
    setOpen(false);
  }

  return (
    <div className="pokemon-combobox" ref={rootRef}>
      {value && !searching ? <PokemonSprite pokemon={value} className="combobox-sprite" /> : <span className="search-icon">⌕</span>}
      <input
        role="combobox"
        aria-label={`${placeName(route.name, language)}: ${t("buscar Pokémon", "search a Pokémon")}`}
        aria-expanded={open}
        aria-controls={`encounters-${route.id}`}
        value={query}
        placeholder={t("Buscar encuentro", "Search an encounter")}
        onFocus={() => setOpen(true)}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") setOpen(false);
          if (event.key === "Enter" && open && options[0]) {
            event.preventDefault();
            select(options[0]);
          }
        }}
      />
      <span className="combobox-chevron">▾</span>
      {open && (
        <div className="combobox-options" id={`encounters-${route.id}`} role="listbox">
          {options.map((pokemon) => (
            <button key={pokemon} type="button" role="option" aria-selected={pokemon === value} onClick={() => select(pokemon)}>
              <PokemonSprite pokemon={pokemon} />
              <span>{pokemonName(pokemon, language)}</span>
            </button>
          ))}
          {options.length === 0 && <p>{searching ? t("Sin resultados", "No results") : t("Escribe para buscar cualquier Pokémon", "Type to search any Pokémon")}</p>}
        </div>
      )}
    </div>
  );
}
