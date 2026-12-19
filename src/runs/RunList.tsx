import { useT } from "../lib/language";
import { useState } from "react";
import { Link } from "react-router";
import { getGame } from "../data/games";
import { getTeamIds, loadRuns, saveRuns } from "../data/storage";
import { isAvailableStatus } from "../data/statuses";
import type { Run } from "../data/types";

export function RunList() {
  const [runs, setRuns] = useState<Run[]>(() => loadRuns());
  const t = useT();

  function handleDelete(id: string) {
    if (!confirm(t("¿Borrar esta run?", "Delete this run?"))) return;
    const next = runs.filter((run) => run.id !== id);
    setRuns(next);
    saveRuns(next);
  }

  return (
    <div className="run-list">
      <div className="page-header"><div><span className="eyebrow">{t("TU AVENTURA NUZLOCKE", "YOUR NUZLOCKE ADVENTURE")}</span><h1>{t("Mis runs", "My runs")}</h1></div><Link to="/new" className="button primary">{t("Nueva run", "New run")}</Link></div>
      {runs.length === 0 ? <div className="empty-state"><p>{t("No tienes ninguna run todavía.", "You have no runs yet.")}</p><Link to="/new" className="button primary">{t("Empezar una Nuzlocke", "Start a Nuzlocke")}</Link></div> : (
        <ul className="runs">
          {runs.map((run) => {
            const game = getGame(run.gameSlug, run.version);
            const dead = run.encounters.filter((encounter) => encounter.status === "dead").length;
            const available = run.encounters.filter((encounter) => isAvailableStatus(encounter.status)).length;
            return (
              <li key={run.id} className="run-card">
                {game?.logoUrl && <img className="run-card-logo" src={game.logoUrl} alt="" />}
                <Link to={`/run/${run.id}`} className="run-link"><div className="run-info"><h2>{run.name}</h2><p className="run-meta">{game?.name ?? run.gameSlug} · {t(`${available} disponibles`, `${available} available`)} · {t(`${getTeamIds(run).length}/6 en equipo`, `${getTeamIds(run).length}/6 in the team`)} · {t(`${dead} caídos`, `${dead} fainted`)} · {t(`${run.defeatedBosses.length} jefes vencidos`, `${run.defeatedBosses.length} bosses beaten`)}</p></div></Link>
                <button type="button" className="button danger small" onClick={() => handleDelete(run.id)}>{t("Borrar", "Delete")}</button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
