import { useSyncExternalStore } from "react";

/** Which games the new-run picker lists: every game, only official ones or only fangames. */
export type GameKinds = "all" | "official" | "fangames";

const KEY = "journey-tracker.gameKinds";
const listeners = new Set<() => void>();

function readPreference(): GameKinds {
  try {
    const value = localStorage.getItem(KEY);
    return value === "official" || value === "fangames" ? value : "all";
  } catch {
    return "all";
  }
}

let preference = readPreference();

export function setGameKinds(next: GameKinds) {
  preference = next;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // Private mode: the choice lasts until reload.
  }
  for (const listener of listeners) listener();
}

export function useGameKinds(): GameKinds {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => preference,
  );
}

export function showsGame(kinds: GameKinds, game: { fangame?: boolean }) {
  if (kinds === "official") return !game.fangame;
  if (kinds === "fangames") return game.fangame === true;
  return true;
}
