import fangamesJson from "./fangames.json";

// Pokémon only a fangame has: their sprites come with the app (scripts/import-cacosdex.mjs).
const SPRITES: Record<string, string> = Object.assign(
  {},
  ...(fangamesJson as { sprites: Record<string, string> }[]).map((game) => game.sprites),
);
const OWN = new Set((fangamesJson as { pokemon: string[] }[]).flatMap((game) => game.pokemon));

export function fangameSprite(slug: string): string | undefined {
  const path = SPRITES[slug];
  return path ? `${import.meta.env.BASE_URL}${path}` : undefined;
}

export function isFangameOnly(slug: string): boolean {
  return OWN.has(slug);
}
