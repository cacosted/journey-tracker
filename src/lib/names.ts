import namesJson from "../data/names.json";
import type { Language } from "./language";

// Spanish and English names by PokéAPI slug, from cacosdex (scripts/import-cacosdex.mjs).
type Pair = [es: string, en: string];
interface Names {
  pokemon: Record<string, Pair>;
  moves: Record<string, Pair>;
  abilities: Record<string, Pair>;
  items: Record<string, Pair>;
  places: Record<string, string>;
}

const NAMES = namesJson as unknown as Names;

const formatSlug = (slug: string) =>
  slug
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");

function pick(pair: Pair | undefined, slug: string, language: Language) {
  if (!pair) return formatSlug(slug);
  return language === "es" ? pair[0] : pair[1];
}

export const pokemonName = (slug: string, language: Language) => pick(NAMES.pokemon[slug], slug, language);
export const moveName = (slug: string, language: Language) => pick(NAMES.moves[slug], slug, language);
export const abilityName = (slug: string, language: Language) => pick(NAMES.abilities[slug], slug, language);
export const itemName = (slug: string, language: Language) => pick(NAMES.items[slug], slug, language);

/** Official places have Spanish names ("Route 19" => "Ruta 19"); the rest stay as they are. */
export function placeName(english: string, language: Language): string {
  if (language === "en") return english;
  const exact = NAMES.places[english];
  if (exact) return exact;
  const route = english.match(/^Route (\d+)(.*)$/);
  if (route) return `Ruta ${route[1]}${route[2]}`;
  // "Aspertia City Gym" => "Gimnasio de Ciudad Engobe"
  const gym = english.match(/^(.*) Gym$/);
  if (gym && NAMES.places[gym[1]]) return `Gimnasio de ${NAMES.places[gym[1]]}`;
  return english;
}

/** Lowercase, without accents or punctuation, for searching. */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Every name a Pokémon goes by: its slug, Spanish and English names, normalized. */
export function pokemonSearchText(slug: string): string {
  const pair = NAMES.pokemon[slug];
  return normalize([slug, ...(pair ?? [])].join(" "));
}

export function placeSearchText(english: string): string {
  return normalize(`${english} ${NAMES.places[english] ?? ""} ${placeName(english, "es")}`);
}

export const KNOWN_POKEMON = Object.keys(NAMES.pokemon);
