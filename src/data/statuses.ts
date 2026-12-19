import type { PokemonStatus } from "./types";

export const STATUS_LABELS: Record<PokemonStatus, string> = {
  alive: "Atrapado",
  received: "Recibido",
  traded: "Intercambiado",
  shiny: "Shiny",
  boxed: "En caja",
  missed: "Perdido",
  dead: "Muerto",
  released: "Liberado",
};

const ENGLISH: Record<PokemonStatus, string> = {
  alive: "Caught",
  received: "Received",
  traded: "Traded",
  shiny: "Shiny",
  boxed: "Boxed",
  missed: "Missed",
  dead: "Fainted",
  released: "Released",
};

export function statusLabel(status: PokemonStatus, language: "es" | "en"): string {
  return language === "es" ? STATUS_LABELS[status] : ENGLISH[status];
}

export function isAvailableStatus(status?: PokemonStatus): boolean {
  return status === "alive" || status === "received" || status === "traded" || status === "shiny" || status === "boxed";
}
