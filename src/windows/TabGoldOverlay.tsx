import React from 'react';
import { AppSnapshot, StaticGameData } from '../shared/types';
import { Coins } from 'lucide-react';

interface TabGoldOverlayProps {
  snapshot: AppSnapshot | null;
  staticData: StaticGameData | null;
}

function fmtGold(v: number): string {
  return `${v.toLocaleString('pl-PL')}g`;
}

function fmtGoldShort(v: number): string {
  return `${(v / 1000).toFixed(1)}k`;
}

function fmtDiff(v: number): string {
  const sign = v > 0 ? '+' : '';
  return `${sign}${v.toLocaleString('pl-PL')}g`;
}

export const TabGoldOverlay: React.FC<TabGoldOverlayProps> = ({ snapshot }) => {
  if (!snapshot) return null;
  const { liveGold, settings, tabOverlay } = snapshot;

  if (!liveGold.isActive && !tabOverlay.preview) {
    return null;
  }

  const offsetY = settings.tabOverlayOffsetY || 0;
  const scale = settings.tabOverlayScale || 1;
  const rowGap = settings.tabOverlayRowGap || 7.0;

  // Resolution-independent vh positioning calibrated for 1080p / 2K / 4K LoL scoreboard
  return (
    <div className="h-screen w-screen bg-transparent pointer-events-none overflow-hidden relative">
      {/* Top Team Item-Gold Header (above scoreboard ban bar) */}
      <div
        style={{
          position: 'fixed',
          left: '50%',
          top: `calc(13.2vh + ${offsetY}px)`,
          transform: `translateX(-50%) scale(${scale})`,
          transformOrigin: 'top center',
          padding: '0.45vh 1.1vh',
          gap: '1.1vh',
          fontSize: '1.15vh',
        }}
        className="rounded-lg bg-obsidian-950/92 border border-hextech-gold/60 shadow-2xl flex items-center backdrop-blur-md whitespace-nowrap"
      >
        <div className="flex items-center" style={{ gap: '0.45vh' }}>
          <span
            className="rounded-full bg-sky-400 shrink-0"
            style={{ width: '0.65vh', height: '0.65vh' }}
          />
          <span className="font-extrabold text-sky-200 tabular-nums">
            {fmtGold(liveGold.blueTotalGold)}
          </span>
        </div>

        <div
          className="flex items-center rounded bg-obsidian-800 border border-obsidian-500/80"
          style={{ gap: '0.4vh', padding: '0.18vh 0.65vh' }}
        >
          <Coins className="text-hextech-gold shrink-0" style={{ width: '1.15vh', height: '1.15vh' }} />
          <span
            className={`font-extrabold tabular-nums ${
              liveGold.totalDiff > 0
                ? 'text-sky-300'
                : liveGold.totalDiff < 0
                ? 'text-rose-300'
                : 'text-slate-200'
            }`}
          >
            {fmtDiff(liveGold.totalDiff)}
          </span>
        </div>

        <div className="flex items-center" style={{ gap: '0.45vh' }}>
          <span className="font-extrabold text-rose-200 tabular-nums">
            {fmtGold(liveGold.redTotalGold)}
          </span>
          <span
            className="rounded-full bg-rose-400 shrink-0"
            style={{ width: '0.65vh', height: '0.65vh' }}
          />
        </div>
      </div>

      {/* 5 Per-Lane Item-Gold Badges centered strictly in the middle gap */}
      {liveGold.lanes.map((lane) => {
        const blueLeads = lane.diff > 0;
        const redLeads = lane.diff < 0;
        const topVh = 32.8 + lane.slot * rowGap;
        return (
          <div
            key={lane.slot}
            style={{
              position: 'fixed',
              left: '50%',
              top: `calc(${topVh}vh + ${offsetY}px)`,
              transform: `translate(-50%, -50%) scale(${scale})`,
              transformOrigin: 'center center',
              minWidth: '6.4vh',
              padding: '0.28vh 0.55vh',
            }}
            className={`rounded-md shadow-lg backdrop-blur-md border flex flex-col items-center justify-center leading-tight whitespace-nowrap ${
              blueLeads
                ? 'bg-obsidian-950/92 border-sky-400/65'
                : redLeads
                ? 'bg-obsidian-950/92 border-rose-400/65'
                : 'bg-obsidian-950/90 border-obsidian-500/80'
            }`}
          >
            <span
              style={{ fontSize: '1.05vh' }}
              className={`font-extrabold tabular-nums ${
                blueLeads ? 'text-sky-300' : redLeads ? 'text-rose-300' : 'text-slate-200'
              }`}
            >
              {blueLeads ? '◀ ' : ''}
              {fmtDiff(lane.diff)}
              {redLeads ? ' ▶' : ''}
            </span>
            <span
              style={{ fontSize: '0.82vh', gap: '0.35vh' }}
              className="flex items-center tabular-nums font-semibold"
            >
              <span className="text-sky-200/90">{fmtGoldShort(lane.blue?.itemGold ?? 0)}</span>
              <span className="text-slate-500">|</span>
              <span className="text-rose-200/90">{fmtGoldShort(lane.red?.itemGold ?? 0)}</span>
            </span>
          </div>
        );
      })}

      {tabOverlay.preview && (
        <div
          style={{
            position: 'fixed',
            left: '50%',
            top: `calc(${32.8 + 5 * rowGap + 2.5}vh + ${offsetY}px)`,
            transform: 'translateX(-50%)',
            fontSize: '1.15vh',
          }}
          className="px-3 py-1 rounded-full bg-hextech-gold/25 border border-hextech-gold font-bold text-hextech-goldLight whitespace-nowrap"
        >
          Tryb podglądu nakładki Tab — dostosuj Offset Y, Skala i Odstęp wierszy w Ustawieniach
        </div>
      )}
    </div>
  );
};
