import React, { useState } from 'react';
import { Trophy, Skull, Clock, Swords } from 'lucide-react';
import { AfterGamePlayer, AfterGameSummary, StaticGameData } from '../shared/types';
import { AppLang, getTranslations } from '../shared/i18n';
import { IconImg } from './IconImg';

interface AfterGameViewProps {
  history: AfterGameSummary[];
  staticData: StaticGameData | null;
  language?: AppLang;
}

function fmtDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const AfterGameView: React.FC<AfterGameViewProps> = ({
  history,
  staticData,
  language = 'pl_PL',
}) => {
  const t = getTranslations(language);
  const [selectedId, setSelectedId] = useState<string>(history[0]?.id || '');
  const active = history.find((m) => m.id === selectedId) || history[0];

  if (!active) {
    return (
      <div className="lf-card rounded-xl p-10 text-center space-y-3">
        <Swords className="w-10 h-10 text-hextech-gold/60 mx-auto" />
        <h3 className="text-base font-bold text-slate-100">{t.afterGame.emptyTitle}</h3>
        <p className="text-xs text-slate-400 max-w-md mx-auto">
          {t.afterGame.emptyBody}
        </p>
      </div>
    );
  }

  const localPlayer = active.players.find((p) => p.isLocalPlayer) || active.players[0];
  const localChamp = staticData?.champions[active.localChampionId];
  const maxDamage = Math.max(1, ...active.players.map((p) => p.damageDealt));
  const bluePlayers = active.players.filter((p) => p.team === 'blue');
  const redPlayers = active.players.filter((p) => p.team === 'red');

  const renderRow = (p: AfterGamePlayer, idx: number) => {
    const champ = staticData?.champions[p.championId];
    const dmgPct = (p.damageDealt / maxDamage) * 100;
    const kda = ((p.kills + p.assists) / Math.max(1, p.deaths)).toFixed(2);
    return (
      <div
        key={`${p.team}-${idx}`}
        className={`grid grid-cols-12 items-center gap-2 px-3 py-2 rounded-lg border text-xs ${
          p.isLocalPlayer
            ? 'bg-hextech-gold/10 border-hextech-gold/50'
            : 'bg-obsidian-850/70 border-obsidian-600/40'
        }`}
      >
        <div className="col-span-3 flex items-center gap-2 min-w-0">
          <IconImg src={champ?.iconUrl} alt={champ?.name || ''} className="w-8 h-8" rounded="rounded-lg border border-obsidian-500" />
          <div className="min-w-0">
            <div className="font-bold text-slate-100 truncate">{p.summonerName}</div>
            <div className="text-[10px] text-slate-400 truncate">{champ?.name || `#${p.championId}`}</div>
          </div>
        </div>

        <div className="col-span-2 text-center tabular-nums">
          <div className="font-bold text-slate-100">
            {p.kills} / <span className="text-rose-300">{p.deaths}</span> / {p.assists}
          </div>
          <div className="text-[10px] text-slate-400">{kda} KDA</div>
        </div>

        <div className="col-span-2 tabular-nums">
          <div className="flex justify-between text-[10px] text-slate-300 mb-1">
            <span>{p.damageDealt.toLocaleString(t.localeCode)}</span>
            <span className="text-slate-500">DMG</span>
          </div>
          <div className="h-1.5 rounded-full bg-obsidian-950 overflow-hidden">
            <div
              className={`h-full rounded-full ${p.team === 'blue' ? 'bg-sky-400' : 'bg-rose-400'}`}
              style={{ width: `${dmgPct}%` }}
            />
          </div>
        </div>

        <div className="col-span-2 text-center tabular-nums text-[11px] text-slate-300">
          <div>
            {p.cs} CS • {p.visionScore} {t.afterGame.visionShort}
          </div>
          <div className="text-[10px] text-hextech-gold">
            {(p.goldEarned / 1000).toFixed(1)}k {t.afterGame.goldShort}
          </div>
        </div>

        <div className="col-span-3 flex items-center justify-end gap-1">
          {Array.from({ length: 6 }, (_, i) => Number(p.items[i] || 0)).map((itemId, i) =>
            itemId > 0 ? (
              <IconImg
                key={i}
                src={staticData?.items[itemId]?.iconUrl}
                alt={staticData?.items[itemId]?.name || String(itemId)}
                title={staticData?.items[itemId]?.name || String(itemId)}
                className="w-6 h-6"
                rounded="rounded border border-obsidian-500"
              />
            ) : (
              <div key={i} className="w-6 h-6 rounded bg-obsidian-900 border border-obsidian-700/60" />
            )
          )}
          {Number(p.items[7] || 0) > 0 && (
            <IconImg
              src={staticData?.items[p.items[7]]?.iconUrl}
              alt={staticData?.items[p.items[7]]?.name || String(p.items[7])}
              title={staticData?.items[p.items[7]]?.name || String(p.items[7])}
              className="w-6 h-6"
              rounded="rounded border border-hextech-gold/60"
            />
          )}
          {Number(p.items[6] || 0) > 0 && (
            <IconImg
              src={staticData?.items[p.items[6]]?.iconUrl}
              alt={staticData?.items[p.items[6]]?.name || String(p.items[6])}
              title={staticData?.items[p.items[6]]?.name || String(p.items[6])}
              className="w-5 h-5 ml-0.5 shrink-0"
              rounded="rounded-full border border-obsidian-500"
            />
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      {/* Match Selector */}
      {history.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {history.map((m) => (
            <button
              key={m.id}
              onClick={() => setSelectedId(m.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border shrink-0 transition ${
                m.id === active.id
                  ? m.win
                    ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-200'
                    : 'bg-rose-500/15 border-rose-500/50 text-rose-200'
                  : 'bg-obsidian-800 border-obsidian-600 text-slate-400 hover:text-slate-200'
              }`}
            >
              {m.win ? t.afterGame.victoryShort : t.afterGame.defeatShort} • {fmtDuration(m.durationSec)}
            </button>
          ))}
        </div>
      )}

      {/* Banner */}
      <div
        className={`rounded-xl p-5 border flex flex-wrap items-center justify-between gap-4 ${
          active.win
            ? 'bg-gradient-to-r from-emerald-950/70 via-obsidian-800 to-obsidian-850 border-emerald-500/40'
            : 'bg-gradient-to-r from-rose-950/70 via-obsidian-800 to-obsidian-850 border-rose-500/40'
        }`}
      >
        <div className="flex items-center gap-4">
          <IconImg
            src={localChamp?.iconUrl}
            alt={localChamp?.name || ''}
            className="w-16 h-16"
            rounded="rounded-xl border-2 border-hextech-gold/60"
          />
          <div>
            <div className="flex items-center gap-2">
              {active.win ? (
                <Trophy className="w-5 h-5 text-emerald-300" />
              ) : (
                <Skull className="w-5 h-5 text-rose-300" />
              )}
              <h2 className={`text-2xl font-extrabold ${active.win ? 'text-emerald-300' : 'text-rose-300'}`}>
                {active.win ? t.afterGame.victory : t.afterGame.defeat}
              </h2>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-300 mt-1">
              <span>{active.queueName}</span>
              <span className="flex items-center gap-1 tabular-nums">
                <Clock className="w-3 h-3" /> {fmtDuration(active.durationSec)}
              </span>
              <span className="tabular-nums font-bold">
                <span className="text-sky-300">{active.blueKills}</span> :{' '}
                <span className="text-rose-300">{active.redKills}</span>
              </span>
            </div>
          </div>
        </div>

        {localPlayer && (
          <div className="flex items-center gap-3 tabular-nums">
            {[
              { label: t.afterGame.statKda, value: `${localPlayer.kills}/${localPlayer.deaths}/${localPlayer.assists}` },
              { label: t.afterGame.statCs, value: `${localPlayer.cs}` },
              { label: t.afterGame.statGold, value: `${(localPlayer.goldEarned / 1000).toFixed(1)}k` },
              { label: t.afterGame.statDamage, value: localPlayer.damageDealt.toLocaleString(t.localeCode) },
              { label: t.afterGame.statVision, value: `${localPlayer.visionScore}` },
            ].map((stat) => (
              <div key={stat.label} className="bg-obsidian-900/75 border border-obsidian-600/60 rounded-lg px-3 py-2 text-center">
                <div className="text-[10px] text-slate-400 uppercase font-semibold">{stat.label}</div>
                <div className="text-sm font-extrabold text-hextech-goldLight mt-0.5">{stat.value}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Compact 5v5 Scoreboard */}
      <div className="space-y-3">
        <div className="space-y-1.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-sky-300 px-1">
            {t.afterGame.blueTeam}
          </div>
          {bluePlayers.map(renderRow)}
        </div>
        <div className="space-y-1.5">
          <div className="text-[11px] font-bold uppercase tracking-wider text-rose-300 px-1">
            {t.afterGame.redTeam}
          </div>
          {redPlayers.map(renderRow)}
        </div>
      </div>
    </div>
  );
};
