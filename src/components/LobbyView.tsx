import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Coins,
  Lock,
  RotateCcw,
  ShieldAlert,
  Swords,
  Users,
} from 'lucide-react';
import { LiveGameGoldState, LobbyPlayer, LobbyState, RoleKey, StaticGameData } from '../shared/types';
import { AppLang, getTranslations, localizePlaystyleTag } from '../shared/i18n';
import { IconImg } from './IconImg';
import { DraftHelperCard } from './DraftHelperCard';

interface LobbyViewProps {
  lobby: LobbyState;
  liveGold: LiveGameGoldState;
  staticData: StaticGameData | null;
  language?: AppLang;
  compact?: boolean;
  onInspectChampion?: (championId: number, role: RoleKey) => void;
}

const TIER_COLORS: Record<string, string> = {
  IRON: 'text-slate-400 border-slate-600/60 bg-slate-800/60',
  BRONZE: 'text-amber-500 border-amber-700/60 bg-amber-950/50',
  SILVER: 'text-slate-200 border-slate-400/50 bg-slate-700/40',
  GOLD: 'text-hextech-gold border-hextech-gold/60 bg-hextech-gold/10',
  PLATINUM: 'text-cyan-300 border-cyan-500/50 bg-cyan-950/50',
  EMERALD: 'text-emerald-300 border-emerald-500/50 bg-emerald-950/50',
  DIAMOND: 'text-sky-300 border-sky-400/60 bg-sky-950/50',
  MASTER: 'text-purple-300 border-purple-500/60 bg-purple-950/50',
  GRANDMASTER: 'text-rose-300 border-rose-500/50 bg-rose-950/50',
  CHALLENGER: 'text-hextech-goldLight border-hextech-gold bg-hextech-gold/20',
  HIDDEN: 'text-slate-400 border-obsidian-500 bg-obsidian-800/80',
  UNRANKED: 'text-slate-400 border-obsidian-500 bg-obsidian-800/80',
};

const TAG_TONE: Record<string, string> = {
  positive: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
  negative: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
  neutral: 'bg-hextech-gold/15 text-hextech-goldLight border-hextech-gold/45',
};

const ROLE_SHORT: Record<string, string> = {
  top: 'TOP',
  jungle: 'JNG',
  mid: 'MID',
  adc: 'ADC',
  support: 'SUPP',
  aram: 'ARAM',
};

const APEX_TIERS = new Set(['MASTER', 'GRANDMASTER', 'CHALLENGER']);

function formatRankTier(tier: string, division: string, unrankedLabel: string): string {
  const upper = String(tier || '').toUpperCase();
  if (!upper || upper === 'UNRANKED' || upper === 'NONE' || upper === 'NA') {
    return unrankedLabel;
  }
  if (APEX_TIERS.has(upper)) {
    return upper;
  }
  const div = String(division || '').trim().toUpperCase();
  if (!div || div === 'NA' || div === 'NONE') {
    return upper;
  }
  return `${upper} ${div}`;
}

function fmtGold(v: number): string {
  return `${v.toLocaleString('pl-PL')}g`;
}

function fmtAbsGold(v: number): string {
  return `${Math.abs(v).toLocaleString('pl-PL')}g`;
}

function fmtTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const LobbyView: React.FC<LobbyViewProps> = ({
  lobby,
  liveGold,
  staticData,
  language = 'pl_PL',
  compact = false,
  onInspectChampion,
}) => {
  const t = getTranslations(language);
  const [swapPending, setSwapPending] = useState<{ team: 'blue' | 'red'; idx: number } | null>(null);
  const [demoView, setDemoView] = useState<'champSelect' | 'inGame'>('champSelect');

  const handleSwapClick = (e: React.MouseEvent, team: 'blue' | 'red', idx: number) => {
    e.stopPropagation();
    if (!swapPending || swapPending.team !== team) {
      setSwapPending({ team, idx });
      return;
    }
    if (swapPending.idx === idx) {
      setSwapPending(null);
      return;
    }
    void window.leagueFriendly.swapLobbyPlayers(team, swapPending.idx, idx);
    setSwapPending(null);
  };

  const handleMove = (e: React.MouseEvent, team: 'blue' | 'red', idx: number, dir: -1 | 1, len: number) => {
    e.stopPropagation();
    const target = idx + dir;
    if (target < 0 || target >= len) return;
    setSwapPending(null);
    void window.leagueFriendly.swapLobbyPlayers(team, idx, target);
  };

  const renderPlayerCard = (p: LobbyPlayer, idx: number, teamLen: number) => {
    const champ = staticData?.champions[p.championId];
    const sp1 = staticData?.spells[p.spell1Id];
    const sp2 = staticData?.spells[p.spell2Id];
    const tierClass = TIER_COLORS[p.tier] || TIER_COLORS.UNRANKED;
    const isSwapSelected = swapPending?.team === p.team && swapPending.idx === idx;
    const isLowLevelSmurf = p.summonerLevel > 0 && p.summonerLevel < 55;

    return (
      <div
        key={`${p.team}-${p.cellId}-${idx}`}
        onClick={() => {
          if (p.championId > 0 && onInspectChampion) {
            onInspectChampion(p.championId, (p.assignedPosition || 'mid') as RoleKey);
          }
        }}
        className={`group rounded-xl ${compact ? 'p-2' : 'p-2.5'} border transition cursor-pointer ${
          isSwapSelected
            ? 'bg-hextech-cyan/15 border-hextech-cyan ring-1 ring-hextech-cyan'
            : p.isLocalPlayer
            ? 'bg-hextech-gold/10 border-hextech-gold/55'
            : 'bg-obsidian-800/80 border-obsidian-600/60 hover:border-obsidian-500'
        }`}
      >
        <div className={`flex items-center ${compact ? 'gap-2' : 'gap-2.5'}`}>
          {/* Tiny manual reorder / swap controls */}
          <div className="flex flex-col items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={(e) => handleMove(e, p.team, idx, -1, teamLen)}
              disabled={idx === 0}
              title={t.lobby.moveUp}
              className="p-0.5 rounded text-slate-500 hover:text-hextech-cyan disabled:opacity-20 transition"
            >
              <ArrowUp className="w-2.5 h-2.5" />
            </button>
            <button
              type="button"
              onClick={(e) => handleSwapClick(e, p.team, idx)}
              title={t.lobby.swapTooltip}
              className={`p-0.5 rounded transition ${
                isSwapSelected
                  ? 'bg-hextech-cyan text-obsidian-950'
                  : 'text-slate-500 hover:text-hextech-goldLight'
              }`}
            >
              <ArrowUpDown className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={(e) => handleMove(e, p.team, idx, 1, teamLen)}
              disabled={idx === teamLen - 1}
              title={t.lobby.moveDown}
              className="p-0.5 rounded text-slate-500 hover:text-hextech-cyan disabled:opacity-20 transition"
            >
              <ArrowDown className="w-2.5 h-2.5" />
            </button>
          </div>

          <div className="relative shrink-0">
            <IconImg
              src={champ?.iconUrl}
              alt={champ?.name || 'Postać'}
              className={compact ? 'w-9 h-9' : 'w-11 h-11'}
              rounded="rounded-lg border border-obsidian-500"
              fallbackText={p.assignedPosition ? ROLE_SHORT[p.assignedPosition] || p.assignedPosition : '?'}
            />
            {p.assignedPosition && (
              <span className="absolute -bottom-1 -left-1 px-1 rounded bg-obsidian-950 border border-obsidian-500 text-[8px] font-bold text-slate-300">
                {ROLE_SHORT[p.assignedPosition] || p.assignedPosition}
              </span>
            )}
          </div>

          <div className="flex flex-col gap-0.5 shrink-0">
            <IconImg src={sp1?.iconUrl} alt={sp1?.name || ''} className="w-4 h-4" rounded="rounded" />
            <IconImg src={sp2?.iconUrl} alt={sp2?.name || ''} className="w-4 h-4" rounded="rounded" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-xs font-bold text-slate-100 truncate">
                    {p.displayName}
                  </span>
                </div>
              </div>

              {/* Rank badge + Account level right underneath */}
              <div className="flex flex-col items-end shrink-0 gap-0.5">
                {p.isHiddenRanked ? (
                  <span className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold border text-slate-400 border-obsidian-500 bg-obsidian-900">
                    <Lock className="w-2.5 h-2.5" /> {t.lobby.hidden}
                  </span>
                ) : (
                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold border shrink-0 ${tierClass}`}>
                    {formatRankTier(p.tier, p.division, t.lobby.unranked)}
                  </span>
                )}
                {!p.isHiddenRanked && p.summonerLevel > 0 && (
                  <span
                    className={`text-[9px] font-bold tabular-nums px-1 rounded ${
                      isLowLevelSmurf
                        ? 'text-amber-300 bg-amber-500/15 border border-amber-500/40'
                        : 'text-slate-400'
                    }`}
                    title={
                      isLowLevelSmurf
                        ? t.lobby.lowLevelTooltip
                        : t.lobby.accountLevelTooltip(p.summonerLevel)
                    }
                  >
                    {t.lobby.levelShort} {p.summonerLevel}
                  </span>
                )}
              </div>
            </div>

            {p.playstyleTags.length > 0 && (
              <div className={`flex items-center gap-1 flex-wrap ${compact ? 'mt-1' : 'mt-1.5'}`}>
                {p.playstyleTags.map((rawTag) => {
                  const tag = localizePlaystyleTag(rawTag, language);
                  return (
                    <span
                      key={tag.id}
                      title={tag.detail}
                      className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${TAG_TONE[tag.tone] || TAG_TONE.neutral}`}
                    >
                      {tag.label}
                    </span>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  const hasLobby = lobby.allies.length > 0 || lobby.enemies.length > 0;
  const isDemo = lobby.source === 'demo';
  const showDraftHelper =
    lobby.queueId !== 450 &&
    (isDemo
      ? demoView === 'champSelect'
      : lobby.phase === 'ChampSelect' && !liveGold.isActive);
  const showLiveGold = liveGold.isActive && (!isDemo || demoView === 'inGame');
  const isChaos = liveGold.localPlayerTeam === 'CHAOS';
  const allyTotalGold = isChaos ? liveGold.redTotalGold : liveGold.blueTotalGold;
  const enemyTotalGold = isChaos ? liveGold.blueTotalGold : liveGold.redTotalGold;
  const allyTotalDiff = allyTotalGold - enemyTotalGold;
  const totalCombined = Math.max(1, allyTotalGold + enemyTotalGold);
  const allyPct = (allyTotalGold / totalCombined) * 100;
  const allyTotalLeads = allyTotalDiff > 0;
  const enemyTotalLeads = allyTotalDiff < 0;

  return (
    <div className={compact ? 'space-y-2.5' : 'space-y-4'}>
      {/* Demo Mode Context Switcher: Champ Select (Draft Helper) vs In Game (Live Gold) */}
      {isDemo && (
        <div className="flex justify-end">
          <div className="inline-flex items-center bg-obsidian-900 border border-obsidian-600 rounded-lg p-0.5 gap-0.5">
            {([
              { id: 'champSelect' as const, label: t.draft.demoChampSelect },
              { id: 'inGame' as const, label: t.draft.demoInGame },
            ]).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDemoView(opt.id)}
                className={`px-2.5 py-1 rounded-md text-[10px] font-bold transition ${
                  demoView === opt.id
                    ? 'bg-hextech-gold text-obsidian-950 shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Contextual Draft Helper (Counters & Synergies) — shown strictly in Champ Select (or Demo Champ Select) */}
      {showDraftHelper && (
        <DraftHelperCard
          lobby={lobby}
          staticData={staticData}
          language={language}
          compact={compact}
          onInspectChampion={onInspectChampion}
        />
      )}

      {/* Live Item Gold Summary (Left = Your Team Blue, Right = Enemies Red) */}
      {showLiveGold && (
        <div className={`lf-card-gold rounded-xl ${compact ? 'p-2.5 space-y-2' : 'p-4 space-y-3'}`}>
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <Coins className="w-4 h-4 text-hextech-gold" />
              <h2 className="text-sm font-extrabold text-hextech-goldLight">
                {t.lobby.liveGoldTitle}
              </h2>
              <span className="px-2 py-0.5 rounded bg-obsidian-900 border border-obsidian-600 text-[10px] font-bold text-slate-300 tabular-nums">
                {fmtTime(liveGold.gameTime)}
              </span>
              {liveGold.source === 'demo' && (
                <span className="px-2 py-0.5 rounded bg-hextech-gold/15 border border-hextech-gold/40 text-[10px] font-bold text-hextech-goldLight">
                  DEMO
                </span>
              )}
            </div>

            <div className="flex items-center gap-3 text-xs font-extrabold tabular-nums">
              <span className="text-sky-300">{fmtGold(allyTotalGold)}</span>
              <span
                className={`px-2 py-0.5 rounded border ${
                  allyTotalLeads
                    ? 'bg-sky-500/20 border-sky-400/60 text-sky-200'
                    : enemyTotalLeads
                    ? 'bg-rose-500/20 border-rose-400/60 text-rose-200'
                    : 'bg-obsidian-800 border-obsidian-500 text-slate-200'
                }`}
              >
                {allyTotalLeads ? '◀ ' : ''}
                {fmtAbsGold(allyTotalDiff)}
                {enemyTotalLeads ? ' ▶' : ''}
              </span>
              <span className="text-rose-300">{fmtGold(enemyTotalGold)}</span>
            </div>
          </div>

          <div className="h-2 w-full rounded-full bg-rose-500/40 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-sky-500 to-hextech-cyan transition-all duration-500"
              style={{ width: `${allyPct}%` }}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-5 gap-2">
            {liveGold.lanes.map((lane) => {
              const ally = isChaos ? lane.red : lane.blue;
              const enemy = isChaos ? lane.blue : lane.red;
              const laneAllyDiff = (ally?.itemGold ?? 0) - (enemy?.itemGold ?? 0);
              const allyChamp = ally ? staticData?.champions[ally.championId] : undefined;
              const enemyChamp = enemy ? staticData?.champions[enemy.championId] : undefined;
              const aLeads = laneAllyDiff > 0;
              const eLeads = laneAllyDiff < 0;
              return (
                <div
                  key={lane.slot}
                  className="rounded-lg bg-obsidian-900/75 border border-obsidian-600/60 p-2 flex flex-col gap-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-slate-400">{lane.label}</span>
                    <span
                      className={`text-[10px] font-extrabold tabular-nums ${
                        aLeads ? 'text-sky-300' : eLeads ? 'text-rose-300' : 'text-slate-400'
                      }`}
                    >
                      {aLeads ? '◀ ' : ''}
                      {fmtAbsGold(laneAllyDiff)}
                      {eLeads ? ' ▶' : ''}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1 min-w-0">
                      <IconImg src={allyChamp?.iconUrl} alt={ally?.championName || ''} className="w-5 h-5" rounded="rounded-full" />
                      <span className="text-[10px] font-semibold text-sky-200 tabular-nums">
                        {fmtGold(ally?.itemGold ?? 0)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 min-w-0">
                      <span className="text-[10px] font-semibold text-rose-200 tabular-nums">
                        {fmtGold(enemy?.itemGold ?? 0)}
                      </span>
                      <IconImg src={enemyChamp?.iconUrl} alt={enemy?.championName || ''} className="w-5 h-5" rounded="rounded-full" />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Ranked Compliance Banner */}
      {lobby.isRankedRestricted && (
        <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-amber-500/10 border border-amber-500/35 text-xs text-amber-200">
          <ShieldAlert className="w-4 h-4 shrink-0" />
          <span>
            <strong>{t.lobby.rankedBannerTitle}</strong> {t.lobby.rankedBannerBody}
          </span>
        </div>
      )}

      {/* Lobby Teams */}
      {!hasLobby ? (
        <div className="lf-card rounded-xl p-10 text-center space-y-3">
          <Users className="w-10 h-10 text-hextech-gold/70 mx-auto" />
          <h3 className="text-base font-bold text-slate-100">{t.lobby.emptyTitle}</h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            {t.lobby.emptyBody}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <Swords className="w-4 h-4 text-hextech-cyan" />
              <h2 className="text-sm font-bold text-slate-100">
                {lobby.queueName || t.lobby.defaultQueue}
              </h2>
              {swapPending && (
                <span className="text-[10px] font-bold text-hextech-cyan bg-hextech-cyan/15 border border-hextech-cyan/50 px-2 py-0.5 rounded-full">
                  {t.lobby.swapPrompt}
                </span>
              )}
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setSwapPending(null);
                  void window.leagueFriendly.resetLaneOrder();
                }}
                title={t.lobby.resetOrderTooltip}
                className="flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-semibold bg-obsidian-800 border border-obsidian-600 text-slate-300 hover:border-hextech-gold/50 hover:text-hextech-goldLight transition"
              >
                <RotateCcw className="w-3 h-3" />
                <span>{t.lobby.resetOrder}</span>
              </button>

              {(lobby.bansBlue.length > 0 || lobby.bansRed.length > 0) && (
                <div className="flex items-center gap-3 text-[10px] text-slate-400">
                  {lobby.bansBlue.length > 0 && (
                    <div className="flex items-center gap-1">
                      <span>{t.lobby.bansBlue}</span>
                      {lobby.bansBlue.map((id, i) => (
                        <IconImg
                          key={i}
                          src={staticData?.champions[id]?.iconUrl}
                          alt={staticData?.champions[id]?.name || ''}
                          className="w-5 h-5 grayscale opacity-80"
                          rounded="rounded"
                        />
                      ))}
                    </div>
                  )}
                  {lobby.bansRed.length > 0 && (
                    <div className="flex items-center gap-1">
                      <span>{t.lobby.bansRed}</span>
                      {lobby.bansRed.map((id, i) => (
                        <IconImg
                          key={i}
                          src={staticData?.champions[id]?.iconUrl}
                          alt={staticData?.champions[id]?.name || ''}
                          className="w-5 h-5 grayscale opacity-80"
                          rounded="rounded"
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className={`grid gap-2.5 ${compact ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1 lg:grid-cols-2'}`}>
            <div className={compact ? 'space-y-1.5' : 'space-y-2'}>
              <div className="text-[11px] font-bold uppercase tracking-wider text-sky-300 px-1">
                {t.lobby.allies} ({lobby.allies.length})
              </div>
              {lobby.allies.map((p, i) => renderPlayerCard(p, i, lobby.allies.length))}
            </div>
            <div className={compact ? 'space-y-1.5' : 'space-y-2'}>
              <div className="text-[11px] font-bold uppercase tracking-wider text-rose-300 px-1">
                {t.lobby.enemies} ({lobby.enemies.length})
              </div>
              {lobby.enemies.map((p, i) => renderPlayerCard(p, i, lobby.enemies.length))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
