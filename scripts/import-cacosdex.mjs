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

// Boundless Black 2's battles, by cacosdex trainer id, from the hack's docs
// (https://magickappy.github.io/boundless-black-2/docs/): the Trainers tab tells which battles are
// multi battles and who fights on the player's side, and the Venues tab has the first Pokémon
// World Tournament. Each key is a boss of nuzlocke.data's Black 2 / White 2; its battles go there,
// the optional ones of that stretch before it. `cap` is the hack's own level cap (Level caps tab),
// `lines` tells the player's starter from Hugh's team (he takes the starter that beats the
// player's). An id may be a { place, name, first } search instead (grunts' ids shift whenever the
// docs add a team). With `versions`, each id is one of the teams the docs give the battle: the run
// picks one (the first by default), or, when they differ in only one or two Pokémon, the first
// team shows the others as alternatives on those Pokémon.
const BOUNDLESS_STORY = {
  r1: [{ boss: "Hugh", group: "rival", ids: ["pokemontrainer-rival", "pokemontrainer-rival-1", "pokemontrainer-rival-2"] }],
  r2: [{ boss: "Hugh", group: "rival", ids: ["pokemontrainer-rival-3", "pokemontrainer-rival-4", "pokemontrainer-rival-5"] }],
  "1n": [{ boss: "Cheren", group: "gym-leader", ids: ["leader-cheren"], cap: 15 }],
  "2n": [
    { boss: "Surge", group: "gym-leader", ids: ["lt-surge"] },
    { boss: "Roxie", group: "gym-leader", ids: ["leader-roxie"], cap: 21 },
  ],
  "3n": [
    { boss: "Dawn", group: "rival", ids: ["pokemontrainer-dawn"] },
    { boss: "Burgh", group: "gym-leader", ids: ["leader-burgh"], cap: 28 },
  ],
  col1: [{ boss: "Colress", group: "evil-team", ids: ["pokemontrainer-colress"] }],
  // A multi battle: Nate or Rosa fights on the player's side.
  subway: [{ boss: "Ingo & Emmet", group: "rival", ids: ["subwayboss-ingo", "subwayboss-emmet"] }],
  "4n": [
    { boss: "Wattson", group: "gym-leader", ids: ["wattson-wattson"] },
    { boss: "Valerie", group: "gym-leader", ids: ["leader-valerie"] },
    { boss: "Elesa", group: "gym-leader", ids: ["leader-elesa"], cap: 34 },
  ],
  "5n": [
    { boss: "Rood", group: "rival", ids: ["pokemontrainer-rood"] },
    { boss: "Clemont", group: "gym-leader", ids: ["leader-clemont"] },
    { boss: "Clay", group: "gym-leader", ids: ["leader-clay"], cap: 38 },
  ],
  // The Driftveil Tournament (Pokémon World Tournament). Hugh and Cheren on the Plasma Frigate in
  // Driftveil fight on the player's side.
  r3: [{ boss: "Hugh", group: "rival", ids: ["pokemontrainer-hugh", "pokemontrainer-hugh-1", "pokemontrainer-hugh-2"] }],
  ch: [{ boss: "Cheren", group: "rival", ids: ["leader-cheren-2"] }],
  col2: [{ boss: "Colress", group: "rival", ids: ["scientist-colress"] }],
  "6c": [
    { boss: "Korrina", group: "gym-leader", ids: ["leader-korrina"] },
    { boss: "Skyla", group: "gym-leader", ids: ["leader-skyla"], cap: 45 },
  ],
  r4: [
    {
      boss: "Hugh",
      group: "rival",
      ids: ["pokemontrainer-rival-15", "pokemontrainer-rival-16", "pokemontrainer-rival-17"],
      lines: "rival",
    },
  ],
  // Lacunosa Town: Hugh fights on the player's side.
  zinz1: [
    { boss: "Misty", group: "gym-leader", ids: ["leader-misty"] },
    { boss: "Zinzolin & Grunt", group: "evil-team", ids: ["teamplasma-zinzolin", { place: "lacunosa-town", name: "Grunt", first: "skuntank" }] },
  ],
  "7n": [
    { boss: "Diantha", group: "champion", ids: ["champion-diantha"] },
    { boss: "Drayden", group: "gym-leader", ids: ["leader-drayden"], cap: 53 },
  ],
  zinz2: [{ boss: "Zinzolin", group: "evil-team", ids: ["teamplasma-zinzolin-1"] }],
  shad: [{ boss: "Shadow", group: "evil-team", ids: ["teamplasma-shadow"] }],
  "8n": [
    { boss: "Nessa", group: "gym-leader", ids: ["leader-nessa"] },
    { boss: "Marlon", group: "gym-leader", ids: ["leader-marlon"], cap: 58 },
  ],
  // Plasma Frigate on Route 21: Hugh fights on the player's side.
  zinz3: [{ boss: "Zinzolin & Grunt", group: "evil-team", ids: ["teamplasma-zinzolin-2", { place: "plasma-frigate-route-21", name: "Grunt", first: "galvantula" }] }],
  zinz4: [
    // Three teams in the docs: one of them is fought.
    {
      boss: "Shadow",
      group: "evil-team",
      ids: ["teamplasma-shadow-1", "teamplasma-shadow-2", "teamplasma-shadow-3"],
      versions: true,
    },
    { boss: "Zinzolin", group: "evil-team", ids: ["teamplasma-zinzolin-3"] },
  ],
  col3: [{ boss: "Colress", group: "evil-team", ids: ["teamplasma-colress-1"] }],
  ghetsis: [
    { boss: "Ghetsis", group: "evil-team", ids: ["teamplasma-ghetsis"] },
    { boss: "Leon", group: "champion", ids: ["champion-leon"] },
  ],
  r5: [
    {
      boss: "Hugh",
      group: "rival",
      ids: ["pokemontrainer-rival-27", "pokemontrainer-rival-28", "pokemontrainer-rival-29"],
    },
  ],
  e1n: [{ boss: "Shauntal", group: "elite-four", ids: ["elitefour-shauntal"] }],
  e2n: [{ boss: "Grimsley", group: "elite-four", ids: ["elitefour-grimsley"] }],
  e3n: [{ boss: "Caitlin", group: "elite-four", ids: ["elitefour-caitlin"] }],
  // nuzlocke.data lists Caitlin twice; the fourth room is Marshal's.
  e4n: [{ boss: "Marshal", group: "elite-four", ids: ["elitefour-marshal"] }],
  cn: [{ boss: "Iris", group: "champion", ids: ["champion-iris"], cap: 74 }],
};

// The post-game's battles (Unova, then Johto), sorted by level among the places. Left out: the
// battles where these trainers fight on the player's side (Cheren in Pinwheel Forest, Silver and
// Lyra, Calem) and the Striaton brothers (the docs don't say which of the three is fought).
const BOUNDLESS_POSTGAME = [
  { boss: "Cheren", group: "rival", ids: ["pokemontrainer-cheren", "pokemontrainer-cheren-1", "pokemontrainer-cheren-2"], versions: true },
  { boss: "Colress", group: "evil-team", ids: ["pokemontrainer-colress-1"] },
  { boss: "Hugh", group: "rival", ids: ["pokemontrainer-rival-18", "pokemontrainer-rival-19", "pokemontrainer-rival-20"], lines: "rival" },
  { boss: "Alder", group: "champion", ids: ["pokemontrainer-alder"] },
  { boss: "Brycen", group: "gym-leader", ids: ["brycen-brycen"] },
  { boss: "Shadow", group: "evil-team", ids: ["teamplasma-shadow-4"] },
  { boss: "Shadow", group: "evil-team", ids: ["teamplasma-shadow-5"] },
  { boss: "Shadow", group: "evil-team", ids: ["teamplasma-shadow-6"] },
  { boss: "Hugh", group: "rival", ids: ["pokemontrainer-rival-9", "pokemontrainer-rival-10", "pokemontrainer-rival-11"] },
  { boss: "Gladion", group: "rival", ids: ["pokemontrainer-gladion"] },
  { boss: "Guzma & Plumeria", group: "evil-team", ids: ["teamskullboss-guzma", "teamskulladmin-plumeria"] },
  { boss: "Bianca", group: "rival", ids: ["pokemontrainer-bianca-1", "pokemontrainer-bianca-2", "pokemontrainer-bianca-3"], versions: true },
  { boss: "Lusamine", group: "evil-team", ids: ["aetherpresident-lusamine"] },
  { boss: "Cyrus", group: "evil-team", ids: ["galacticboss-cyrus"] },
  { boss: "Iono", group: "gym-leader", ids: ["leader-iono"] },
  { boss: "Colress", group: "evil-team", ids: ["teamplasma-colress"] },
  { boss: "Shauntal", group: "elite-four", ids: ["elitefour-shauntal-2"] },
  { boss: "Grimsley", group: "elite-four", ids: ["elitefour-grimsley-2"] },
  { boss: "Caitlin", group: "elite-four", ids: ["elitefour-caitlin-2"] },
  { boss: "Marshal", group: "elite-four", ids: ["elitefour-marshal-2"] },
  // N's Castle: five teams in the docs.
  {
    boss: "N",
    group: "rival",
    ids: ["pokemontrainer-n", "pokemontrainer-n-1", "pokemontrainer-n-2", "pokemontrainer-n-3", "pokemontrainer-n-4"],
    versions: true,
  },
  { boss: "Lusamine", group: "evil-team", ids: ["motherbeast-lusamine"] },
  { boss: "Iris", group: "champion", ids: ["champion-iris-2"] },
  { boss: "Cynthia", group: "champion", ids: ["pokemontrainer-cynthia"] },
  ...["abigail", "brent", "carleigh", "daneil", "elie", "frederick", "gail", "harmon", "iria", "jariel"].map((name) => ({
    boss: name.charAt(0).toUpperCase() + name.slice(1),
    group: "rival",
    ids: [`bosstrainer-${name}`],
  })),
  { boss: "Eusine", group: "rival", ids: ["mysteryman-eusine"] },
  { boss: "Chuck", group: "gym-leader", ids: ["leader-chuck"] },
  { boss: "Jasmine", group: "gym-leader", ids: ["leader-jasmine"] },
  { boss: "Thom & Kae", group: "rival", ids: ["doubleteam-thom-kae"] },
  { boss: "Falkner", group: "gym-leader", ids: ["leader-falkner"] },
  { boss: "Silver", group: "rival", ids: ["pokemontrainer-silver-1"] },
  { boss: "Morty", group: "gym-leader", ids: ["leader-morty"] },
  { boss: "Mable", group: "evil-team", ids: ["teamflareadmin-mable"] },
  { boss: "Bugsy", group: "gym-leader", ids: ["leader-bugsy"] },
  { boss: "Bryony", group: "evil-team", ids: ["teamflareadmin-bryony", "teamflareadmin-bryony-1"], versions: true },
  { boss: "Xerosic", group: "evil-team", ids: ["teamflare-xerosic"] },
  { boss: "Whitney", group: "gym-leader", ids: ["leader-whitney"] },
  { boss: "Pryce", group: "gym-leader", ids: ["leader-pryce"] },
  { boss: "Clair", group: "gym-leader", ids: ["leader-clair"] },
  { boss: "Proton", group: "evil-team", ids: ["executive-proton"] },
  { boss: "Lysandre", group: "evil-team", ids: ["teamflareboss-lysandre", "teamflareboss-lysandre-1"], versions: true },
  { boss: "AZ", group: "rival", ids: ["pokemontrainer-az"] },
  { boss: "Silver", group: "rival", ids: ["pokemontrainer-silver-2"] },
  { boss: "Cynthia", group: "champion", ids: ["pokemontrainer-cynthia-1"] },
  { boss: "Will", group: "elite-four", ids: ["elitefour-will"] },
  { boss: "Koga", group: "elite-four", ids: ["elitefour-koga"] },
  { boss: "Bruno", group: "elite-four", ids: ["elitefour-bruno"] },
  { boss: "Karen", group: "elite-four", ids: ["elitefour-karen"] },
  { boss: "Lance", group: "champion", ids: ["champion-lance"] },
  { boss: "Red", group: "champion", ids: ["pokemontrainer-red"] },
  { boss: "Hilda", group: "rival", ids: ["pokemontrainer-hilda"] },
  { boss: "Hilbert", group: "rival", ids: ["pokemontrainer-hilbert"] },
];

// Trainer pictures: the app looks up Showdown's by the boss's name; these have another name there,
// and the Boss Trainers, the hack's own characters, have none (their pictures, from the hack's
// docs, are in public/fangames/boundless-black-2/trainers/).
const BOUNDLESS_SPRITES = {
  Surge: "ltsurge",
  "Ingo & Emmet": "ingo",
  "Zinzolin & Grunt": "zinzolin",
  "Guzma & Plumeria": "guzma",
  Shadow: "shadowtriad",
  "Thom & Kae": "doubleteam",
};
const BOUNDLESS_IMAGES = ["Abigail", "Brent", "Carleigh", "Daneil", "Elie", "Frederick", "Gail", "Harmon", "Iria", "Jariel"];

function boundlessImage(name) {
  const path = `fangames/boundless-black-2/trainers/${name.toLowerCase()}.png`;
  if (!existsSync(join(ROOT, "public", path))) throw new Error(`Boundless Black 2: no picture ${path}`);
  return path;
}

// One Boundless Black 2 battle of BOUNDLESS_STORY or BOUNDLESS_POSTGAME, in nuzlocke.data's shape.
function boundlessBattle(spec, trainers, pokemonSlug, moveSlug, abilitySlug, itemSlug, placeName, slug) {
  const find = (ref) => {
    if (typeof ref === "string") return trainers.get(ref);
    const matches = [...trainers.values()].filter(
      (trainer) =>
        trainer.name === ref.name &&
        trainer.places.includes(ref.place) &&
        pokemonSlug(trainer.pokemon[0]?.pokemon) === ref.first,
    );
    if (matches.length > 1) throw new Error(`Boundless Black 2: ${JSON.stringify(ref)} matches ${matches.length} trainers`);
    return matches[0];
  };
  const member = (id) => (entry) => {
    const name = pokemonSlug(entry.pokemon);
    if (!name) throw new Error(`Boundless Black 2: unknown Pokémon ${entry.pokemon} in ${id}`);
    return {
      name,
      level: String(entry.level),
      moves: entry.moves.map((move) => moveSlug.get(move)).filter(Boolean),
      ability: abilitySlug.get(entry.ability),
      held: entry.item ? itemSlug.get(entry.item) : undefined,
    };
  };
  const found = spec.ids.map((ref) => {
    const trainer = find(ref);
    if (!trainer) throw new Error(`Boundless Black 2: cacosdex has no trainer ${JSON.stringify(ref)} (${spec.boss})`);
    return trainer;
  });
  const place = found[0].places[0];

  let pokemon;
  let teams;
  if (spec.versions) {
    const versions = found.map((trainer) => {
      const team = trainer.pokemon.map(member(trainer.id));
      // "Battle 2 · with Zoroark" => Zoroark's slug; "Lv 88–90" => no Pokémon, the levels tell.
      const lead = (trainer.variant ?? "").match(/with (.+)$/)?.[1];
      const leadSlug = lead && team.find((item) => item.name.startsWith(lead.toLowerCase().replace(/[^a-z0-9]+/g, "-")))?.name;
      const levels = team.map((item) => Number(item.level));
      const low = Math.min(...levels);
      const high = Math.max(...levels);
      return { label: { pokemon: leadSlug, levels: low === high ? String(low) : `${low}–${high}` }, pokemon: team };
    });
    const [first, ...others] = versions;
    const differs = (a, b) => a.name !== b.name || a.level !== b.level;
    const slots = new Set();
    for (const other of others) {
      if (other.pokemon.length !== first.pokemon.length) slots.add(-1);
      else other.pokemon.forEach((item, index) => differs(item, first.pokemon[index]) && slots.add(index));
    }
    if (!slots.has(-1) && slots.size <= 2) {
      // One or two Pokémon change: the first team, with the others on those Pokémon.
      pokemon = first.pokemon.map((item, index) => {
        if (!slots.has(index)) return item;
        const alternatives = [];
        for (const other of others) {
          const alternative = other.pokemon[index];
          if (differs(alternative, item) && !alternatives.some((seen) => !differs(seen, alternative))) alternatives.push(alternative);
        }
        return { ...item, alternatives };
      });
    } else {
      pokemon = first.pokemon;
      teams = versions;
    }
  } else {
    pokemon = [];
    for (const trainer of found) {
      const names = trainer.pokemon.map((entry) => pokemonSlug(entry.pokemon));
      let starter = variant(trainer.variant).starter;
      if (!starter && spec.lines) {
        starter = Object.keys(RIVAL_LINES).find((type) => RIVAL_LINES[type].some((name) => names.includes(name)));
        if (!starter) throw new Error(`Boundless Black 2: no starter line in ${trainer.id}`);
      }
      pokemon.push(...trainer.pokemon.map(member(trainer.id)).map((item) => ({ ...item, starter })));
    }
  }

  const value = `${slug}-${found[0].id}`;
  return {
    value,
    level: Math.max(...pokemon.map((item) => Number(item.level))),
    boss: {
      name: spec.boss,
      pokemon,
      ...(teams ? { teams } : {}),
      ...(spec.cap ? { levelCap: spec.cap } : {}),
      ...(BOUNDLESS_SPRITES[spec.boss] ? { sprite: BOUNDLESS_SPRITES[spec.boss] } : {}),
      ...(BOUNDLESS_IMAGES.includes(spec.boss) ? { image: boundlessImage(spec.boss) } : {}),
    },
    step: { type: "gym", name: placeName.get(place) ?? spec.boss, value, group: spec.group, boss: spec.boss },
  };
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
    // Black 2's story order (nuzlocke.data), with the hack's encounters and the battles of
    // BOUNDLESS_STORY in place of nuzlocke.data's; the post-game (Unova and Johto) after it, by level.
    const trainers = new Map(en.trainers.map((trainer) => [trainer.id, trainer]));
    const pushBoundless = (spec) => {
      const battle = boundlessBattle(spec, trainers, pokemonSlug, moveSlug, abilitySlug, itemSlug, placeName, slug);
      league[battle.value] = battle.boss;
      steps.push(battle.step);
      return battle;
    };
    const backbone = read(join(ROOT, "src/data/routes.json")).b2w2;
    const missing = new Set(Object.keys(BOUNDLESS_STORY));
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
      const specs = BOUNDLESS_STORY[entry.value];
      if (!specs) throw new Error(`Boundless Black 2: no battles for nuzlocke.data's ${entry.value} (${entry.boss})`);
      missing.delete(entry.value);
      for (const spec of specs) pushBoundless(spec);
    }
    if (missing.size) throw new Error(`Boundless Black 2: ${[...missing].join(", ")} not in nuzlocke.data's B2W2`);
    // Then everything else (post-game Unova, Johto), by level.
    const rest = [
      ...routes.filter((route) => !usedRoutes.has(route.slug)).map((route) => ({ level: route.level, route })),
      ...BOUNDLESS_POSTGAME.map((spec) => {
        const battle = boundlessBattle(spec, trainers, pokemonSlug, moveSlug, abilitySlug, itemSlug, placeName, slug);
        return { level: battle.level + 0.5, spec };
      }),
    ].sort((a, b) => a.level - b.level);
    for (const item of rest) {
      if (item.route) pushRoute(item.route);
      else pushBoundless(item.spec);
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

// Runs keep the bosses they beat by id: when a boss's id changes, the old id goes in its aliases
// so the app still counts it as beaten (the same trainer: same name, same highest level, and the
// old team's Pokémon all in the new one).
const previousFile = join(ROOT, "src/data/fangames.json");
const previous = existsSync(previousFile) && readFileSync(previousFile, "utf8").trim() ? JSON.parse(readFileSync(previousFile, "utf8")) : [];
for (const game of fangames) {
  const before = previous.find((item) => item.slug === game.slug);
  if (!before) continue;
  const highest = (boss) => Math.max(0, ...boss.pokemon.map((member) => Number(member.level)));
  const claimed = new Set();
  for (const [value, boss] of Object.entries(game.league)) {
    const aliases = new Set();
    for (const [oldValue, oldBoss] of Object.entries(before.league)) {
      if (oldValue === value || claimed.has(oldValue) || game.league[oldValue]) continue;
      const names = new Set(boss.pokemon.map((member) => member.name));
      const same =
        oldBoss.name === boss.name &&
        highest(oldBoss) === highest(boss) &&
        oldBoss.pokemon.every((member) => names.has(member.name));
      if (same) {
        claimed.add(oldValue);
        aliases.add(oldValue);
        for (const alias of oldBoss.aliases ?? []) aliases.add(alias);
      }
    }
    for (const alias of before.league[value]?.aliases ?? []) aliases.add(alias);
    if (aliases.size) boss.aliases = [...aliases];
  }
}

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
