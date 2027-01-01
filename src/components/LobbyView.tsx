import React from 'react';
import { Coins, Lock, ShieldAlert, Swords, Users } from 'lucide-react';
import { LiveGameGoldState, LobbyPlayer, LobbyState, RoleKey, StaticGameData } from '../shared/types';
import { IconImg } from './IconImg';

interface LobbyViewProps {
  lobby: LobbyState;
  liveGold: LiveGameGoldState;
  staticData: StaticGameData | null;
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
  GRANDMASTER: 'text-rose-300 border-rose-500/60 bg-rose-950/50',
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
  jungle: 'JGL',
  mid: 'MID',
  adc: 'ADC',
  support: 'SUP',
  aram: 'ARAM',
};

function fmtGold(v: number): string {
  return `${v.toLocaleString('pl-PL')}g`;
}

function fmtDiff(diff: number): string {
  const sign = diff > 0 ? '+' : '';
  return `${sign}${diff.toLocaleString('pl-PL')}g`;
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
  compact = false,
  onInspectChampion,
}) => {
  const renderPlayerCard = (p: LobbyPlayer) => {
    const champ = staticData?.champions[p.championId];
    const sp1 = staticData?.spells[p.spell1Id];
    const sp2 = staticData?.spells[p.spell2Id];
    const tierClass = TIER_COLORS[p.tier] || TIER_COLORS.UNRANKED;

    return (
      <div
        key={`${p.team}-${p.cellId}`}
        onClick={() => {
          if (p.championId > 0 && onInspectChampion) {
            onInspectChampion(p.championId, (p.assignedPosition || 'mid') as RoleKey);
          }
        }}
        className={`rounded-xl ${compact ? 'p-2' : 'p-2.5'} border transition cursor-pointer ${
          p.isLocalPlayer
            ? 'bg-hextech-gold/10 border-hextech-gold/55'
            : 'bg-obsidian-800/80 border-obsidian-600/60 hover:border-obsidian-500'
        }`}
      >
        <div className={`flex items-center ${compact ? 'gap-2' : 'gap-2.5'}`}>
          <div className="relative shrink-0">
            <IconImg
              src={champ?.iconUrl}
              alt={champ?.name || 'Postać'}
              className={compact ? 'w-9 h-9' : 'w-11 h-11'}
              rounded="rounded-lg border border-obsidian-500"
              fallbackText={p.assignedPosition || '?'}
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
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-xs font-bold text-slate-100 truncate">
                  {p.displayName}
                </span>
                {p.tagLine && !p.isHiddenRanked && (
                  <span className="text-[10px] text-slate-500 shrink-0">#{p.tagLine}</span>
                )}
              </div>
              {p.isHiddenRanked ? (
                <span className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold border text-slate-400 border-obsidian-500 bg-obsidian-900">
                  <Lock className="w-2.5 h-2.5" /> Ukryty
                </span>
              ) : (
                <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold border shrink-0 ${tierClass}`}>
                  {p.tier === 'UNRANKED' ? 'Unranked' : `${p.tier} ${p.division}`}
                </span>
              )}
            </div>

            {!p.isHiddenRanked && (
              <div className="flex items-center gap-3 mt-0.5 text-[10px] tabular-nums text-slate-400">
                {p.winRate > 0 && (
                  <span className={p.winRate >= 52 ? 'text-emerald-300 font-semibold' : p.winRate <= 47 ? 'text-rose-300 font-semibold' : 'text-slate-300'}>
                    WR {p.winRate.toFixed(1)}%
                  </span>
                )}
                {p.recentGamesCount > 0 && (
                  <span>
                    KDA {p.avgKills.toFixed(1)}/{p.avgDeaths.toFixed(1)}/{p.avgAssists.toFixed(1)}
                  </span>
                )}
                {p.avgCsPerMin > 0 && <span>{p.avgCsPerMin.toFixed(1)} CS/m</span>}
                {p.avgVisionPerMin > 0 && <span>{p.avgVisionPerMin.toFixed(1)} Wiz/m</span>}
              </div>
            )}

            {p.playstyleTags.length > 0 && (
              <div className={`flex items-center gap-1 flex-wrap ${compact ? 'mt-1' : 'mt-1.5'}`}>
                {p.playstyleTags.map((tag) => (
                  <span
                    key={tag.id}
                    title={tag.detail}
                    className={`px-1.5 py-0.5 rounded text-[9px] font-bold border ${TAG_TONE[tag.tone] || TAG_TONE.neutral}`}
                  >
                    {tag.label}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  const hasLobby = lobby.allies.length > 0 || lobby.enemies.length > 0;
  const totalCombined = Math.max(1, liveGold.blueTotalGold + liveGold.redTotalGold);
  const bluePct = (liveGold.blueTotalGold / totalCombined) * 100;

  return (
    <div className={compact ? 'space-y-2.5' : 'space-y-4'}>
      {/* Live Item Gold Summary */}
      {liveGold.isActive && (
        <div className={`lf-card-gold rounded-xl ${compact ? 'p-2.5 space-y-2' : 'p-4 space-y-3'}`}>
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <Coins className="w-4 h-4 text-hextech-gold" />
              <h2 className="text-sm font-extrabold text-hextech-goldLight">
                Podsumowanie złota z przedmiotów (na żywo)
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
              <span className="text-sky-300">{fmtGold(liveGold.blueTotalGold)}</span>
              <span
                className={`px-2 py-0.5 rounded border ${
                  liveGold.totalDiff >= 0
                    ? 'bg-sky-500/15 border-sky-400/50 text-sky-200'
                    : 'bg-rose-500/15 border-rose-400/50 text-rose-200'
                }`}
              >
                {fmtDiff(liveGold.totalDiff)}
              </span>
              <span className="text-rose-300">{fmtGold(liveGold.redTotalGold)}</span>
            </div>
          </div>

          <div className="h-2 w-full rounded-full bg-rose-500/40 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-sky-500 to-hextech-cyan transition-all duration-500"
              style={{ width: `${bluePct}%` }}
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-5 gap-2">
            {liveGold.lanes.map((lane) => {
              const bChamp = lane.blue ? staticData?.champions[lane.blue.championId] : undefined;
              const rChamp = lane.red ? staticData?.champions[lane.red.championId] : undefined;
              return (
                <div
                  key={lane.slot}
                  className="rounded-lg bg-obsidian-900/75 border border-obsidian-600/60 p-2 flex flex-col gap-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold text-slate-400">{lane.label}</span>
                    <span
                      className={`text-[10px] font-extrabold tabular-nums ${
                        lane.diff > 0
                          ? 'text-sky-300'
                          : lane.diff < 0
                          ? 'text-rose-300'
                          : 'text-slate-400'
                      }`}
                    >
                      {fmtDiff(lane.diff)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1 min-w-0">
                      <IconImg src={bChamp?.iconUrl} alt={lane.blue?.championName || ''} className="w-5 h-5" rounded="rounded-full" />
                      <span className="text-[10px] font-semibold text-sky-200 tabular-nums">
                        {fmtGold(lane.blue?.itemGold ?? 0)}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 min-w-0">
                      <span className="text-[10px] font-semibold text-rose-200 tabular-nums">
                        {fmtGold(lane.red?.itemGold ?? 0)}
                      </span>
                      <IconImg src={rChamp?.iconUrl} alt={lane.red?.championName || ''} className="w-5 h-5" rounded="rounded-full" />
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
            <strong>Tryb rankingowy (Solo/Duo):</strong> Riot Games ukrywa tożsamość graczy w ekranie wyboru bohaterów.
            LeagueFriendly w pełni respektuje tę zasadę i nie próbuje jej omijać. Statystyki i style gry są widoczne w trybach Normal i ARAM oraz po starcie gry.
          </span>
        </div>
      )}

      {/* Lobby Teams */}
      {!hasLobby ? (
        <div className="lf-card rounded-xl p-10 text-center space-y-3">
          <Users className="w-10 h-10 text-hextech-gold/70 mx-auto" />
          <h3 className="text-base font-bold text-slate-100">Czekam na lobby lub grę League of Legends</h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto">
            Uruchom klienta LoL i wejdź do wyboru bohaterów (Normal/ARAM), aby zobaczyć rangi i style gry, albo włącz
            <strong> Tryb Demo</strong> na górnym pasku, żeby przetestować wszystkie funkcje od razu.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2">
              <Swords className="w-4 h-4 text-hextech-cyan" />
              <h2 className="text-sm font-bold text-slate-100">
                {lobby.queueName || 'Wybór bohaterów'}
              </h2>
            </div>

            {(lobby.bansBlue.length > 0 || lobby.bansRed.length > 0) && (
              <div className="flex items-center gap-3 text-[10px] text-slate-400">
                {lobby.bansBlue.length > 0 && (
                  <div className="flex items-center gap-1">
                    <span>Bany niebiescy:</span>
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
                    <span>Czerwoni:</span>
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

          <div className={`grid gap-2.5 ${compact ? 'grid-cols-1 md:grid-cols-2' : 'grid-cols-1 lg:grid-cols-2'}`}>
            <div className={compact ? 'space-y-1.5' : 'space-y-2'}>
              <div className="text-[11px] font-bold uppercase tracking-wider text-sky-300 px-1">
                Twoja drużyna ({lobby.allies.length})
              </div>
              {lobby.allies.map(renderPlayerCard)}
            </div>
            <div className={compact ? 'space-y-1.5' : 'space-y-2'}>
              <div className="text-[11px] font-bold uppercase tracking-wider text-rose-300 px-1">
                Przeciwnicy ({lobby.enemies.length})
              </div>
              {lobby.enemies.map(renderPlayerCard)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
