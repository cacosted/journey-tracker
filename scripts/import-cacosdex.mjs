// Builds Journey Tracker's data from cacosdex's game bundles (https://github.com/cacosted/cacosdex):
//
// - src/data/names.json: Spanish and English names of every Pokémon, move, ability, item and
//   official place, by PokéAPI slug (places by English name), for the language switch and the
//   search in both languages.
// - src/data/fangames.json: the fangames' routes, bosses and own Pokémon, in the shape of
//   nuzlocke.data's routes.json and league.json, plus public/fangames/<slug>/ (logo and the
//   sprites of Pokémon only the fangame has).
//
// Boundless Black 2 follows Black 2's story, so its Unova part takes Black 2 / White 2's order from
// nuzlocke.data and fills it with the hack's encounters and teams; Johto and the post-game come
// after, sorted by level. This Gym of Mine keeps the game's own order of places.
//
//   node scripts/import-cacosdex.mjs [path to cacosdex]   (default ../cacosdex)

import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CACOSDEX = resolve(process.argv[2] ?? join(ROOT, "..", "cacosdex"));
const DATA = join(CACOSDEX, "web/public/data");
const FANGAMES = ["boundless-black-2", "this-gym-of-mine"];

const read = (path) => JSON.parse(readFileSync(path, "utf8"));
const bundle = (language, slug) => read(join(DATA, language, "game", `${slug}.json`));

// Names ------------------------------------------------------------------------------------------

const names = { pokemon: {}, moves: {}, abilities: {}, items: {}, places: {} };
const slugs = readdirSync(join(DATA, "es", "game")).map((file) => file.replace(/\.json$/, ""));

for (const slug of slugs) {
  const es = bundle("es", slug);
  const en = bundle("en", slug);
  for (const kind of ["pokemon", "moves", "abilities", "items"]) {
    const english = new Map(en[kind].map((entry) => [entry.id, entry.name]));
    for (const entry of es[kind]) {
      // Official entries first: a fangame never renames an official Pokémon.
      if (names[kind][entry.slug] && entry.id >= 100000) continue;
      names[kind][entry.slug] ??= [entry.name, english.get(entry.id) ?? entry.name];
    }
  }
  for (const place of es.places ?? []) {
    if (place.englishName && place.englishName !== place.name) names.places[place.englishName] ??= place.name;
  }
}

// Fangames ---------------------------------------------------------------------------------------

const STARTER_TYPES = { Snivy: "grass", Tepig: "fire", Oshawott: "water" };
// The rival takes the starter that beats the player's: his line tells which one the player chose.
const RIVAL_LINES = {
  grass: ["tepig", "pignite", "emboar"],
  water: ["snivy", "servine", "serperior"],
  fire: ["oshawott", "dewott", "samurott"],
};
const BOSS_CLASSES = /^(Leader|Gym Leader|Elite Four|Champion|Pokémon Trainer|Subway Boss|Team Plasma|Rider Gang|Mystery Man|Galactic Boss|Team Flare Boss|Team Skull Boss|Mother Beast)$/;

function group(className) {
  if (/Leader/.test(className)) return "gym-leader";
  if (/Elite Four/.test(className)) return "elite-four";
  if (/Champion/.test(className)) return "champion";
  if (/Plasma|Galactic|Flare|Skull|Rider|Mystery|Mother/.test(className)) return "evil-team";
  return "rival";
}

// "Battle 2 · if you chose Snivy" => { battle: 2, starter: "grass", challenge: false, other }
function variant(text) {
  const parts = (text ?? "").split(" · ").filter(Boolean);
  const out = { battle: 1, starter: undefined, challenge: false, other: false };
  for (const part of parts) {
    const battle = part.match(/^Battle (\d+)$/);
    const starter = part.match(/^if you chose (\w+)$/);
    if (battle) out.battle = Number(battle[1]);
    else if (starter) out.starter = STARTER_TYPES[starter[1]];
    else if (part === "Challenge Mode") out.challenge = true;
    else out.other = true;
  }
  return out;
}

function makeFangame(slug) {
  const es = bundle("es", slug);
  const en = bundle("en", slug);
  const pokemon = new Map(en.pokemon.map((entry) => [entry.id, entry]));
  const moveSlug = new Map(en.moves.map((entry) => [entry.id, entry.slug]));
  const abilitySlug = new Map(en.abilities.map((entry) => [entry.id, entry.slug]));
  const itemSlug = new Map(en.items.map((entry) => [entry.id, entry.slug]));
  const placeOrder = new Map(en.places.map((place, index) => [place.slug, index]));
  const placeName = new Map(en.places.map((place) => [place.slug, place.englishName ?? place.name]));
  const pokemonSlug = (id) => pokemon.get(id)?.slug;

  // Fangame-only Pokémon: their sprites come with the app.
  const sprites = {};
  const publicDir = join(ROOT, "public", "fangames", slug);
  mkdirSync(join(publicDir, "pokemon"), { recursive: true });
  for (const entry of en.pokemon) {
    if (entry.id < 100000 || !entry.sprite) continue;
    const file = join(CACOSDEX, "web/public", entry.sprite);
    if (!existsSync(file)) continue;
    const name = `${entry.slug}.png`;
    copyFileSync(file, join(publicDir, "pokemon", name));
    sprites[entry.slug] = `fangames/${slug}/pokemon/${name}`;
  }
  const logo = join(CACOSDEX, "web/public/fangames", slug, "logo.png");
  if (existsSync(logo)) copyFileSync(logo, join(publicDir, "logo.png"));

  // Wild Pokémon of each place, and the lowest wild level (to sort places by).
  const routes = en.places
    .filter((place) => place.pokemon.length > 0)
    .map((place) => {
      const encounters = [];
      let level = Infinity;
      for (const table of place.pokemon) {
        for (const row of table.rows) {
          const name = pokemonSlug(row.pokemon);
          if (name && !encounters.includes(name)) encounters.push(name);
          const low = Number.parseInt(row.levels, 10);
          if (low > 0) level = Math.min(level, low);
        }
      }
      return { slug: place.slug, name: place.englishName ?? place.name, encounters, level, order: placeOrder.get(place.slug) };
    });

  // Bosses: one per battle; starter versions merge into one team, Challenge Mode is left out.
  const battles = [];
  for (const trainer of en.trainers) {
    if (!BOSS_CLASSES.test(trainer.className)) continue;
    const v = variant(trainer.variant);
    if (v.challenge) continue;
    const key = `${trainer.class}|${trainer.name}|${v.battle}`;
    let battle = battles.find((item) => item.key === key);
    if (!battle) {
      battle = {
        key,
        name: trainer.name === "Rival" ? "Hugh" : trainer.name,
        className: trainer.className,
        place: trainer.places[0],
        pokemon: [],
        seen: new Set(),
      };
      battles.push(battle);
    }
    // Versions without a named starter ("Version 2", "with Simipour"): the player's starter comes
    // from the rival's line; any other version after the first is left out.
    if (v.other) {
      const names = trainer.pokemon.map((member) => pokemonSlug(member.pokemon));
      v.starter = Object.keys(RIVAL_LINES).find((type) => RIVAL_LINES[type].some((name) => names.includes(name)));
    }
    const seenKey = v.starter ?? "any";
    if (battle.seen.has(seenKey)) continue;
    battle.seen.add(seenKey);
    for (const member of trainer.pokemon) {
      const name = pokemonSlug(member.pokemon);
      if (!name) continue;
      battle.pokemon.push({
        name,
        level: String(member.level),
        moves: member.moves.map((id) => moveSlug.get(id)).filter(Boolean),
        ability: abilitySlug.get(member.ability),
        held: member.item ? itemSlug.get(member.item) : undefined,
        starter: v.starter,
      });
    }
  }
  for (const battle of battles) {
    battle.level = Math.max(0, ...battle.pokemon.map((member) => Number(member.level)));
    battle.value = `${slug}-${battles.indexOf(battle)}`;
  }

  const league = {};
  const steps = [];
  const usedRoutes = new Set();
  const usedBattles = new Set();
  const pushRoute = (route, name = route.name) => {
    usedRoutes.add(route.slug);
    steps.push({ type: "route", name, encounters: route.encounters });
  };
  const pushBattle = (battle, location) => {
    usedBattles.add(battle);
    league[battle.value] = { name: battle.name, pokemon: battle.pokemon };
    steps.push({
      type: "gym",
      name: location ?? placeName.get(battle.place) ?? battle.className,
      value: battle.value,
      group: group(battle.className),
      boss: battle.name,
    });
  };

  if (slug === "boundless-black-2") {
    // Black 2's story order (nuzlocke.data), with the hack's encounters and teams.
    const backbone = read(join(ROOT, "src/data/routes.json")).b2w2;
    let topLevel = 0;
    for (const entry of backbone) {
      if (entry.type === "route") {
        if (entry.name === "Starter") {
          steps.push({ type: "route", name: "Starter", encounters: ["snivy", "tepig", "oshawott"] });
          continue;
        }
        const matches = routes.filter((route) => route.name === entry.name || route.name.startsWith(`${entry.name}: `));
        const encounters = [...new Set(matches.flatMap((route) => route.encounters))];
        for (const route of matches) usedRoutes.add(route.slug);
        steps.push({ type: "route", name: entry.name, encounters });
        continue;
      }
      // nuzlocke.data lists Caitlin twice; the fourth room is Marshal's.
      const wanted = entry.value === "e4n" ? "Marshal" : (entry.boss ?? "").split(" & ")[0];
      const candidates = battles.filter((item) => !usedBattles.has(item) && item.name === wanted);
      // The battle fought where the guide says (Driftveil Tournament => Driftveil City), else the next one.
      const town = entry.name.split(" ")[0];
      // A post-game rematch fought in the same place is no story battle: keep levels near the
      // story's highest so far.
      const fits = (item) => item.level >= topLevel - 10 && item.level <= topLevel + 20;
      const battle =
        candidates.find((item) => fits(item) && (placeName.get(item.place) ?? "").split(" ")[0] === town) ??
        candidates.find(fits);
      if (battle) {
        pushBattle(battle, entry.name);
        topLevel = Math.max(topLevel, battle.level);
      }
    }
    // Then everything else (post-game Unova, Johto), by level.
    const rest = [
      ...routes.filter((route) => !usedRoutes.has(route.slug)).map((route) => ({ level: route.level, route })),
      ...battles
        .filter((battle) => !usedBattles.has(battle) && /Leader|Elite Four|Champion/.test(battle.className))
        .map((battle) => ({ level: battle.level + 0.5, battle })),
    ].sort((a, b) => a.level - b.level);
    for (const item of rest) {
      if (item.route) pushRoute(item.route);
      else pushBattle(item.battle);
    }
  } else {
    // The game's own order of places; bosses where they're fought.
    // Bosses of the hub town (before the first route) come last.
    const first = Math.min(...routes.map((route) => route.order));
    const items = [
      ...routes.map((route) => ({ order: route.order, route })),
      ...battles.map((battle) => {
        const order = placeOrder.get(battle.place) ?? Infinity;
        return { order: order < first ? Infinity : order + 0.5, battle };
      }),
    ].sort((a, b) => a.order - b.order);
    for (const item of items) {
      if (item.route) pushRoute(item.route, item.route.name === "Starter Park" ? "Starter" : item.route.name);
      else pushBattle(item.battle);
    }
  }

  return {
    slug,
    name: es.game.name,
    generation: slug === "boundless-black-2" ? 5 : 8,
    logo: existsSync(logo) ? `fangames/${slug}/logo.png` : undefined,
    routes: steps,
    league,
    sprites,
    pokemon: en.pokemon.filter((entry) => entry.id >= 100000).map((entry) => entry.slug),
  };
}

const fangames = FANGAMES.filter((slug) => existsSync(join(DATA, "es", "game", `${slug}.json`))).map(makeFangame);

writeFileSync(join(ROOT, "src/data/names.json"), JSON.stringify(names));
writeFileSync(join(ROOT, "src/data/fangames.json"), JSON.stringify(fangames));
for (const game of fangames) {
  const bosses = game.routes.filter((step) => step.type === "gym").length;
  console.log(`${game.slug}: ${game.routes.length - bosses} routes, ${bosses} bosses, ${Object.keys(game.sprites).length} own sprites`);
}
console.log(
  `names: ${Object.keys(names.pokemon).length} Pokémon, ${Object.keys(names.moves).length} moves, ` +
    `${Object.keys(names.abilities).length} abilities, ${Object.keys(names.items).length} items, ${Object.keys(names.places).length} places`,
);
