import { useState } from "react";
import { useNavigate } from "react-router";
import { GAMES } from "../data/games";
import { generateId, loadRuns, saveRuns } from "../data/storage";
import type { GameSlug, Run } from "../data/types";
import { setGameKinds, showsGame, useGameKinds, type GameKinds } from "../lib/gameKinds";
import { useT } from "../lib/language";
import { VersionSelect } from "../ui/VersionSelect";

export function RunForm() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [gameSlug, setGameSlug] = useState<GameSlug>("scarlet-violet");
  const [version, setVersion] = useState("scarlet");
  const [dupesClause, setDupesClause] = useState(true);
  const [levelCap, setLevelCap] = useState(true);
  const [shinyClause, setShinyClause] = useState(false);
  const selectedGame = GAMES.find((game) => game.slug === gameSlug)!;
  const t = useT();
  const kinds = useGameKinds();
  // Fangames first, then the official games, as cacosdex lists them.
  const listed = [...GAMES.filter((game) => game.fangame), ...GAMES.filter((game) => !game.fangame)].filter(
    (game) => game.slug === gameSlug || showsGame(kinds, game),
  );
  const KIND_LABELS: Record<GameKinds, string> = {
    all: t("Todos", "All"),
    official: t("Oficiales", "Official"),
    fangames: "Fangames",
  };

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;

    const now = Date.now();
    const run: Run = {
      id: generateId(),
      name: trimmed,
      gameSlug,
      version,
      createdAt: now,
      updatedAt: now,
      encounters: [],
      defeatedBosses: [],
      rules: { dupesClause, levelCap, shinyClause },
    };

    const runs = loadRuns();
    runs.unshift(run);
    saveRuns(runs);
    navigate(`/run/${run.id}`);
  }

  return (
    <div className="run-form">
      <h1>{t("Nueva run", "New run")}</h1>
      <form onSubmit={handleSubmit}>
        <label>
          {t("Nombre de la run", "Run name")}
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t("Ej. Nuzlocke loco de Cacosted", "E.g. Cacosted's crazy Nuzlocke")}
            required
          />
        </label>

        <div className="game-select-head">
          <div className="game-select-label">{t("Juego", "Game")}</div>
          <div className="game-kinds" role="radiogroup" aria-label={t("Juegos que se muestran", "Games shown")}>
            {(Object.keys(KIND_LABELS) as GameKinds[]).map((kind) => (
              <button key={kind} type="button" role="radio" aria-checked={kinds === kind} className={kinds === kind ? "active" : ""} onClick={() => setGameKinds(kind)}>
                {KIND_LABELS[kind]}
              </button>
            ))}
          </div>
        </div>
        <div className="game-select-grid" role="radiogroup" aria-label={t("Juego", "Game")}>
          {listed.map((game) => (
            <button
              key={game.slug}
              type="button"
              role="radio"
              aria-checked={gameSlug === game.slug}
              className={`game-card ${gameSlug === game.slug ? "selected" : ""} ${game.fangame ? "fangame" : ""}`}
              onClick={() => {
                setGameSlug(game.slug);
                setVersion(game.versions[0].id);
              }}
              title={game.name}
            >
              {game.logoUrl ? (
                <>
                  <img
                    className="game-card-image"
                    src={game.logoUrl}
                    alt={game.name}
                    loading="lazy"
                  />
                  {game.fangame && <span className="game-card-name fangame-name">{game.name}</span>}
                </>
              ) : (
                <div
                  className="game-card-logo"
                  style={{ background: game.logoColor, color: "#fff" }}
                >
                  <span className="game-card-gen">Gen {game.generation}</span>
                  <span className="game-card-name">{game.logoText}</span>
                </div>
              )}
            </button>
          ))}
        </div>
        <VersionSelect game={selectedGame} value={version} onChange={setVersion} />

        <fieldset>
          <legend>{t("Reglas", "Rules")}</legend>
          <label className="checkbox">
            <input
              type="checkbox"
              checked={dupesClause}
              onChange={(e) => setDupesClause(e.target.checked)}
            />
            {t("Cláusula de repetidos (Dupes Clause)", "Dupes Clause")}
          </label>
          <label className="checkbox">
            <input
              type="checkbox"
              checked={levelCap}
              onChange={(e) => setLevelCap(e.target.checked)}
            />
            Level cap
          </label>
          <label className="checkbox">
            <input
              type="checkbox"
              checked={shinyClause}
              onChange={(e) => setShinyClause(e.target.checked)}
            />
            {t("Cláusula shiny", "Shiny Clause")}
          </label>
        </fieldset>

        <div className="form-actions">
          <button type="submit" className="button primary">
            {t("Crear run", "Create run")}
          </button>
        </div>
      </form>
    </div>
  );
}
