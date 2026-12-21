import type { Game, Run } from "./types";

// A route's id carries its place in the game's journey (`<game>-route-<order>-<name>`), and a
// boss's id may change when the game's data is fixed. When the data changes, a run's encounters
// and beaten bosses are found again: routes by name, bosses by the ids they used to have.
export function rescueRun(run: Run, game: Game): Run {
  const routeIds = new Set([...game.routes, ...(run.customRoutes ?? [])].map((route) => route.id));
  const byName = new Map<string, string[]>();
  for (const route of game.routes) {
    const name = route.id.match(/-route-\d+-(.+)$/)?.[1];
    if (name) byName.set(name, [...(byName.get(name) ?? []), route.id]);
  }
  const routeId = (id: string) => {
    if (routeIds.has(id)) return id;
    const name = id.match(/-route-\d+-(.+)$/)?.[1];
    const matches = name ? byName.get(name) ?? [] : [];
    return matches.length === 1 ? matches[0] : id;
  };
  const bossIds = new Set(game.bosses.map((boss) => boss.id));
  const bossId = (id: string) => bossIds.has(id) ? id : game.bosses.find((boss) => boss.aliases?.includes(id))?.id ?? id;

  const encounters = run.encounters.map((encounter) => {
    const id = routeId(encounter.routeId);
    return id === encounter.routeId ? encounter : { ...encounter, routeId: id };
  });
  const hiddenRouteIds = run.hiddenRouteIds?.map(routeId);
  const defeatedBosses = [...new Set(run.defeatedBosses.map(bossId))];
  const changed =
    encounters.some((encounter, index) => encounter !== run.encounters[index]) ||
    hiddenRouteIds?.some((id, index) => id !== run.hiddenRouteIds?.[index]) ||
    defeatedBosses.length !== run.defeatedBosses.length ||
    defeatedBosses.some((id, index) => id !== run.defeatedBosses[index]);
  return changed ? { ...run, encounters, hiddenRouteIds, defeatedBosses } : run;
}
