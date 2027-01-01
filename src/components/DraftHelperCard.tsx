import React, { useEffect, useMemo, useState } from 'react';
import { Sparkles, Swords, Users } from 'lucide-react';
import { DraftHelperData, DraftRecommendation, LobbyState, RoleKey, StaticGameData } from '../shared/types';
import { AppLang, getTranslations } from '../shared/i18n';
import { IconImg } from './IconImg';

interface DraftHelperCardProps {
  lobby: LobbyState;
  staticData: StaticGameData | null;
  language: AppLang;
  compact?: boolean;
  onInspectChampion?: (championId: number, role: RoleKey) => void;
}

const ROLE_SHORT: Record<string, string> = {
  top: 'TOP',
  jungle: 'JNG',
  mid: 'MID',
  adc: 'ADC',
  support: 'SUPP',
  aram: 'ARAM',
};

export const DraftHelperCard: React.FC<DraftHelperCardProps> = ({
  lobby,
  staticData,
  language,
  compact = false,
  onInspectChampion,
}) => {
  const t = getTranslations(language);
  const [selectedEnemyId, setSelectedEnemyId] = useState<number | undefined>(undefined);
  const [selectedAllyId, setSelectedAllyId] = useState<number | undefined>(undefined);
  const [data, setData] = useState<DraftHelperData | null>(null);
  const [loading, setLoading] = useState(false);

  const enemyChampIds = useMemo(
    () => lobby.enemies.map((p) => p.championId).filter((id) => id > 0),
    [lobby.enemies]
  );
  const allyChampIds = useMemo(
    () =>
      lobby.allies
        .filter((p) => !p.isLocalPlayer)
        .map((p) => p.championId)
        .filter((id) => id > 0),
    [lobby.allies]
  );
  const excludedChampIds = useMemo(() => {
    const set = new Set<number>();
    for (const id of lobby.bansBlue) if (id > 0) set.add(id);
    for (const id of lobby.bansRed) if (id > 0) set.add(id);
    for (const p of lobby.enemies) if (p.championId > 0) set.add(p.championId);
    for (const p of lobby.allies) if (!p.isLocalPlayer && p.championId > 0) set.add(p.championId);
    return Array.from(set);
  }, [lobby.bansBlue, lobby.bansRed, lobby.enemies, lobby.allies]);

  useEffect(() => {
    if (selectedEnemyId && !enemyChampIds.includes(selectedEnemyId)) {
      setSelectedEnemyId(undefined);
    }
  }, [enemyChampIds, selectedEnemyId]);

  useEffect(() => {
    if (selectedAllyId && !allyChampIds.includes(selectedAllyId)) {
      setSelectedAllyId(undefined);
    }
  }, [allyChampIds, selectedAllyId]);

  const enemyKey = enemyChampIds.join(',');
  const allyKey = allyChampIds.join(',');
  const excludedKey = excludedChampIds.join(',');

  useEffect(() => {
    if (lobby.myRole === 'aram' || (enemyChampIds.length === 0 && allyChampIds.length === 0)) {
      setData(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    void window.leagueFriendly
      .getDraftRecommendations({
        myRole: lobby.myRole,
        enemyChampIds,
        allyChampIds,
        excludedChampIds,
        preferredEnemyId: selectedEnemyId,
        preferredAllyId: selectedAllyId,
      })
      .then((res) => {
        if (!cancelled) {
          setData(res);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setData(null);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [lobby.myRole, enemyKey, allyKey, excludedKey, selectedEnemyId, selectedAllyId]);

  if (lobby.myRole === 'aram') return null;

  const activeEnemyId = data?.counterTargetChampId || selectedEnemyId || 0;
  const activeAllyId = data?.synergyAllyChampId || selectedAllyId || 0;
  const enemyChamp = activeEnemyId ? staticData?.champions[activeEnemyId] : undefined;
  const allyChamp = activeAllyId ? staticData?.champions[activeAllyId] : undefined;

  const renderChip = (rec: DraftRecommendation, tone: 'counter' | 'synergy') => {
    const ch = staticData?.champions[rec.championId];
    const chName = ch?.name || `#${rec.championId}`;
    return (
      <button
        key={`${tone}-${rec.championId}`}
        type="button"
        onClick={() => onInspectChampion?.(rec.championId, rec.role)}
        title={`${chName} • ${rec.winRate.toFixed(1)}% WR • ${rec.matches.toLocaleString(t.localeCode)} ${t.draft.gamesShort} — ${t.draft.clickForBuild}`}
        className="flex items-center gap-2 rounded-lg bg-obsidian-900/80 border border-obsidian-600/70 hover:border-hextech-gold/70 hover:bg-obsidian-800 px-2 py-1.5 transition text-left"
      >
        <IconImg
          src={ch?.iconUrl}
          alt={chName}
          className="w-7 h-7 shrink-0"
          rounded="rounded-md border border-obsidian-500"
        />
        <div className="min-w-0 leading-tight">
          <div className="text-[11px] font-bold text-slate-100 truncate max-w-[82px]">
            {chName}
          </div>
          <div
            className={`text-[10px] font-extrabold tabular-nums ${
              tone === 'counter' ? 'text-emerald-300' : 'text-sky-300'
            }`}
          >
            {rec.winRate.toFixed(1)}%
          </div>
        </div>
      </button>
    );
  };

  return (
    <div className={`lf-card-gold rounded-xl ${compact ? 'p-2.5 space-y-2' : 'p-3.5 space-y-2.5'}`}>
      {/* Slim header */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-hextech-gold shrink-0" />
          <h2 className="text-sm font-extrabold text-hextech-goldLight">{t.draft.title}</h2>
          <span className="px-1.5 py-0.5 rounded bg-obsidian-900 border border-hextech-cyan/50 text-[10px] font-extrabold text-hextech-cyan">
            {ROLE_SHORT[lobby.myRole] || lobby.myRole.toUpperCase()}
          </span>
        </div>

        {enemyChampIds.length > 1 && (
          <div className="flex items-center gap-1">
            {enemyChampIds.map((id) => {
              const ch = staticData?.champions[id];
              const isSelected = id === activeEnemyId;
              return (
                <button
                  key={`enemy-switch-${id}`}
                  type="button"
                  onClick={() => setSelectedEnemyId(id)}
                  title={t.draft.countersTitle(ch?.name || `#${id}`)}
                  className={`rounded-full p-0.5 transition ${
                    isSelected
                      ? 'ring-2 ring-rose-400 scale-105'
                      : 'opacity-55 hover:opacity-100'
                  }`}
                >
                  <IconImg
                    src={ch?.iconUrl}
                    alt={ch?.name || String(id)}
                    className="w-6 h-6"
                    rounded="rounded-full"
                  />
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 2-column Counters & Synergies */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* Left: Counters */}
        <div className="rounded-lg bg-obsidian-900/55 border border-obsidian-600/60 p-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              {enemyChamp ? (
                <IconImg
                  src={enemyChamp.iconUrl}
                  alt={enemyChamp.name}
                  className="w-5 h-5 shrink-0"
                  rounded="rounded-full border border-rose-400/60"
                />
              ) : (
                <Swords className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              )}
              <span className="text-[11px] font-bold text-slate-200 truncate">
                {enemyChamp
                  ? t.draft.countersTitle(enemyChamp.name)
                  : t.draft.countersEmpty}
              </span>
            </div>
            {data?.counterTargetRole && enemyChamp && (
              <span className="px-1.5 py-0.5 rounded bg-obsidian-800 border border-obsidian-600 text-[9px] font-bold text-rose-300 shrink-0">
                {ROLE_SHORT[data.counterTargetRole] || data.counterTargetRole.toUpperCase()}
              </span>
            )}
          </div>

          {loading && !data ? (
            <div className="text-[11px] text-slate-400 py-2">{t.draft.loading}</div>
          ) : data && data.counters.length > 0 ? (
            <div className="flex items-center flex-wrap gap-1.5">
              {data.counters.map((c) => renderChip(c, 'counter'))}
            </div>
          ) : (
            <div className="text-[11px] text-slate-500 py-1.5">
              {loading ? t.draft.loading : t.draft.countersEmpty}
            </div>
          )}
        </div>

        {/* Right: Synergies */}
        <div className="rounded-lg bg-obsidian-900/55 border border-obsidian-600/60 p-2.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              {allyChamp ? (
                <IconImg
                  src={allyChamp.iconUrl}
                  alt={allyChamp.name}
                  className="w-5 h-5 shrink-0"
                  rounded="rounded-full border border-sky-400/60"
                />
              ) : (
                <Users className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              )}
              <span className="text-[11px] font-bold text-slate-200 truncate">
                {allyChamp
                  ? t.draft.synergiesTitle(allyChamp.name)
                  : t.draft.synergiesEmpty}
              </span>
            </div>

            {allyChampIds.length > 1 && (
              <div className="flex items-center gap-1 shrink-0">
                {allyChampIds.map((id) => {
                  const ch = staticData?.champions[id];
                  const isSelected = id === activeAllyId;
                  return (
                    <button
                      key={`ally-switch-${id}`}
                      type="button"
                      onClick={() => setSelectedAllyId(id)}
                      title={t.draft.synergiesTitle(ch?.name || `#${id}`)}
                      className={`rounded-full p-0.5 transition ${
                        isSelected
                          ? 'ring-2 ring-sky-400 scale-105'
                          : 'opacity-50 hover:opacity-100'
                      }`}
                    >
                      <IconImg
                        src={ch?.iconUrl}
                        alt={ch?.name || String(id)}
                        className="w-5 h-5"
                        rounded="rounded-full"
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {loading && !data ? (
            <div className="text-[11px] text-slate-400 py-2">{t.draft.loading}</div>
          ) : data && data.synergies.length > 0 ? (
            <div className="flex items-center flex-wrap gap-1.5">
              {data.synergies.map((s) => renderChip(s, 'synergy'))}
            </div>
          ) : (
            <div className="text-[11px] text-slate-500 py-1.5">
              {loading ? t.draft.loading : t.draft.synergiesEmpty}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
