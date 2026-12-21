// Pokémon Showdown names its sprites after its own ids, not PokéAPI's slugs: species whose name has
// a hyphen are written together (mr-mime → mrmime, iron-hands → ironhands), a form is one word
// after the species (charizard-mega-x → charizard-megax), and default forms have no suffix
// (aegislash-shield → aegislash). This turns a PokéAPI slug into the name of its Showdown sprite.

// Species whose PokéAPI slug has a hyphen in the species name itself.
const JOINED = [
  "mr-mime", "mime-jr", "mr-rime", "porygon-z", "type-null", "ho-oh", "jangmo-o", "hakamo-o", "kommo-o",
  "tapu-koko", "tapu-lele", "tapu-bulu", "tapu-fini", "chi-yu", "chien-pao", "ting-lu", "wo-chien",
  "great-tusk", "scream-tail", "brute-bonnet", "flutter-mane", "slither-wing", "sandy-shocks", "roaring-moon",
  "walking-wake", "gouging-fire", "raging-bolt", "nidoran-f", "nidoran-m",
];

// Forms Showdown draws as the species itself.
const DEFAULT_FORM =
  /-(male|shield|disguised|amped|single-strike|incarnate|average|50|standard|normal|ordinary|aria|land|baile|midday|solo|full-belly|zero|family-of-four|two-segment|red-striped|curly|green-plumage|own-tempo|battle-bond)$/;

// Forms Showdown names its own way.
const SPECIAL: Record<string, string> = {
  "pikachu-original-cap": "pikachu-original",
  "eiscue-ice": "eiscue",
  "meowstic-female": "meowstic-f",
  "indeedee-female": "indeedee-f",
  "basculegion-female": "basculegion-f",
  "oinkologne-female": "oinkologne-f",
  "necrozma-dawn": "necrozma-dawnwings",
  "necrozma-dusk": "necrozma-duskmane",
  "tauros-paldea-aqua-breed": "tauros-paldeaaqua",
  "tauros-paldea-blaze-breed": "tauros-paldeablaze",
  "tauros-paldea-combat-breed": "tauros-paldeacombat",
  "squawkabilly-blue-plumage": "squawkabilly-blue",
  "squawkabilly-yellow-plumage": "squawkabilly-yellow",
  "squawkabilly-white-plumage": "squawkabilly-white",
};

export function showdownSpriteName(slug: string): string {
  if (SPECIAL[slug]) return SPECIAL[slug];
  const name = slug.replace(DEFAULT_FORM, "");
  const species =
    JOINED.find((item) => name === item || name.startsWith(`${item}-`)) ??
    (name.match(/^iron-[a-z]+/)?.[0]) ??
    name.split("-")[0];
  const form = name.slice(species.length).replace(/^-/, "").replace(/-/g, "");
  return species.replace(/-/g, "") + (form ? `-${form}` : "");
}
