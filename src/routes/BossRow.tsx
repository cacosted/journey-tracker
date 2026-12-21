import { useEffect, useState } from "react";
import { getTrainerSpriteUrl } from "../data/pokeapi";
import { useLanguage, useT } from "../lib/language";
import { abilityName, itemName, moveName, placeName, pokemonName } from "../lib/names";
import type { Boss, BossPokemon } from "../data/types";
import { PokemonSprite } from "../ui/PokemonSprite";

interface BossRowProps {
  boss: Boss;
  defeated: boolean;
  showLevelCap: boolean;
  starterType?: "fire" | "water" | "grass";
  /** The team picked when the boss has several (index into boss.teams). */
  teamIndex?: number;
  onSelectTeam?: (index: number) => void;
  onToggleDefeated: () => void;
}

export function BossRow({ boss, defeated, showLevelCap, starterType = "fire", teamIndex = 0, onSelectTeam, onToggleDefeated }: BossRowProps) {
  const [expanded, setExpanded] = useState(false);
  const t = useT();
  const language = useLanguage();
  const option = boss.teams?.[teamIndex] ?? boss.teams?.[0];
  const team = (option?.team ?? boss.team).filter((member) => !member.starter || member.starter === starterType);
  const level = t("Nv.", "Lv.");
  const alternatives = (member: BossPokemon) =>
    member.alternatives?.length
      ? t("También puede ser", "It can also be") + ": " + member.alternatives.map((alternative) => `${pokemonName(alternative.pokemonName ?? "", language)} (${level} ${alternative.level})`).join(t(" o ", " or "))
      : undefined;
  const levelCap = boss.gameLevelCap ?? (team.length ? Math.max(...team.map((member) => member.level)) : boss.levelCap);

  return (
    <article className={`boss-line ${defeated ? "defeated" : ""} ${expanded ? "expanded" : ""}`}>
      <div className="boss-summary">
        <button type="button" className="boss-accordion" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>
          <span className="accordion-arrow">{expanded ? "▾" : "▸"}</span>
          <TrainerSprite boss={boss} />
          <span className="boss-heading">
            <span className="boss-name-row"><strong>{boss.name}</strong>{boss.speciality && <span className={`type-badge type-${boss.speciality}`}>{boss.speciality}</span>}</span>
            <span className="boss-location">{placeName(boss.location, language)}</span>
            {boss.spriteCredit && <small>{t("Sprite por", "Sprite by")} {boss.spriteCredit}</small>}
          </span>
        </button>
        {boss.teams && boss.teams.length > 1 && (
          <label className="boss-team-select" title={t("La documentación da varios equipos para este combate: elige el que te tocó.", "The docs give this battle several teams: pick the one you got.")}>
            <span>{t("Equipo", "Team")}</span>
            <select value={boss.teams.indexOf(option!)} onChange={(event) => onSelectTeam?.(Number(event.target.value))}>
              {boss.teams.map((item, index) => (
                <option key={index} value={index}>
                  {item.label.pokemon ? `${pokemonName(item.label.pokemon, language)} · ` : ""}{level} {item.label.levels}
                </option>
              ))}
            </select>
          </label>
        )}
        <div className="boss-mini-team" aria-label={t("Equipo rival", "Opponent's team")}>
          {team.map((member, index) => (
            <span key={`${member.pokemonName}-${index}`} className={`boss-mini-member ${member.alternatives?.length ? "has-alternatives" : ""}`} title={alternatives(member)}>
              <PokemonSprite pokemon={member.pokemonName ?? member.pokemonId ?? 0} />
              {member.alternatives?.length ? <b aria-hidden="true">?</b> : null}
            </span>
          ))}
        </div>
        {showLevelCap && levelCap !== undefined && <div className="boss-level-cap"><span>LEVEL CAP</span><strong>{levelCap}</strong></div>}
        <button type="button" className={`boss-vs ${defeated ? "won" : ""}`} title={defeated ? t("Marcar como pendiente", "Mark as pending") : t("Marcar jefe vencido", "Mark the boss as beaten")} aria-label={defeated ? t(`Reactivar a ${boss.name}`, `Undo beating ${boss.name}`) : t(`Marcar a ${boss.name} como vencido`, `Mark ${boss.name} as beaten`)} onClick={onToggleDefeated}>{defeated ? "✓" : "VS"}</button>
      </div>
      {defeated && <span className="defeated-stamp">{t("VENCIDO", "BEATEN")}</span>}
      {expanded && (
        <div className="boss-details">
          {team.map((member, index) => {
            const pokemon = member.pokemonName ?? String(member.pokemonId ?? 0);
            return (
              <div className={`boss-pokemon-card ${member.alternatives?.length ? "has-alternatives" : ""}`} key={`${pokemon}-${index}`} title={alternatives(member)}>
                <div className="boss-pokemon-top">
                  <div><small>{t("NIVEL", "LEVEL")}</small><strong>{member.level}</strong></div>
                  <PokemonSprite pokemon={pokemon} />
                </div>
                <h3>{pokemonName(pokemon, language)}</h3>
                {member.ability && <p className="boss-ability">{abilityName(member.ability, language)}</p>}
                {member.item && <p className="boss-item">{t("Objeto", "Item")}: {itemName(member.item, language)}</p>}
                <div className="boss-moves">
                  {(member.moves ?? []).map((move) => <span key={move}>{moveName(move, language)}</span>)}
                </div>
                {member.tera && <span className="tera-label">TERA {member.tera}</span>}
                {member.alternatives?.length ? <p className="boss-alternatives">{alternatives(member)}</p> : null}
              </div>
            );
          })}
          {team.length === 0 && <p>{t("No hay datos del equipo para este combate.", "There is no team data for this battle.")}</p>}
        </div>
      )}
    </article>
  );
}

export function TrainerSprite({ boss }: { boss: Boss }) {
  const src = boss.image ?? getTrainerSpriteUrl(boss.trainerSprite ?? boss.name);
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  return (
    <span className="trainer-sprite">
      {failed ? <span>{boss.name.charAt(0)}</span> : <img src={src} alt={boss.name} loading="lazy" onError={() => setFailed(true)} />}
    </span>
  );
}
