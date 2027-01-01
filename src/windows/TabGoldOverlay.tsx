import React from 'react';
import { AppSnapshot, StaticGameData } from '../shared/types';
import { getTranslations } from '../shared/i18n';
import { Coins } from 'lucide-react';

interface TabGoldOverlayProps {
  snapshot: AppSnapshot | null;
  staticData: StaticGameData | null;
}

function fmtGold(v: number): string {
  return `${v.toLocaleString('pl-PL')}g`;
}

function fmtAbsGold(v: number): string {
  return `${Math.abs(v).toLocaleString('pl-PL')}g`;
}

export const TabGoldOverlay: React.FC<TabGoldOverlayProps> = ({ snapshot }) => {
  if (!snapshot) return null;
  const { liveGold, settings, tabOverlay } = snapshot;
  const t = getTranslations(settings.language);

  if (!liveGold.isActive && !tabOverlay.preview) {
    return null;
  }

  const offsetY = settings.tabOverlayOffsetY || 0;
  const scale = settings.tabOverlayScale || 1;
  const rowGap = settings.tabOverlayRowGap || 7.0;
  const blueTotalLeads = liveGold.totalDiff > 0;
  const redTotalLeads = liveGold.totalDiff < 0;

  return (
    <div className="h-screen w-screen bg-transparent pointer-events-none overflow-hidden relative">
      {/* Top Team Item-Gold Header (NO + / - signs, winning team color only) */}
      <div
        style={{
          position: 'fixed',
          left: '50%',
          top: `calc(13.2vh + ${offsetY}px)`,
          transform: `translateX(-50%) scale(${scale})`,
          transformOrigin: 'top center',
          padding: '0.45vh 1.2vh',
          gap: '1.15vh',
          fontSize: '1.2vh',
          backgroundColor: 'rgba(6, 9, 15, 0.98)',
          boxShadow: '0 4px 16px rgba(0, 0, 0, 0.95)',
        }}
        className="rounded-lg border-[1.5px] border-hextech-gold/80 flex items-center whitespace-nowrap"
      >
        <div className="flex items-center" style={{ gap: '0.45vh' }}>
          <span
            className="rounded-full bg-sky-400 shrink-0"
            style={{ width: '0.7vh', height: '0.7vh' }}
          />
          <span className="font-extrabold text-sky-300 tabular-nums" style={{ textShadow: '0 1px 2px #000' }}>
            {fmtGold(liveGold.blueTotalGold)}
          </span>
        </div>

        <div
          className={`flex items-center rounded border-[1.5px] ${
            blueTotalLeads
              ? 'border-sky-400/90 bg-sky-950/90'
              : redTotalLeads
              ? 'border-rose-400/90 bg-rose-950/90'
              : 'border-slate-500/70 bg-obsidian-900'
          }`}
          style={{ gap: '0.4vh', padding: '0.18vh 0.75vh' }}
        >
          <Coins className="text-hextech-gold shrink-0" style={{ width: '1.15vh', height: '1.15vh' }} />
          <span
            className={`font-extrabold tabular-nums ${
              blueTotalLeads
                ? 'text-sky-200'
                : redTotalLeads
                ? 'text-rose-200'
                : 'text-slate-200'
            }`}
            style={{ textShadow: '0 1px 2px #000' }}
          >
            {blueTotalLeads ? '◀ ' : ''}
            {fmtAbsGold(liveGold.totalDiff)}
            {redTotalLeads ? ' ▶' : ''}
          </span>
        </div>

        <div className="flex items-center" style={{ gap: '0.45vh' }}>
          <span className="font-extrabold text-rose-300 tabular-nums" style={{ textShadow: '0 1px 2px #000' }}>
            {fmtGold(liveGold.redTotalGold)}
          </span>
          <span
            className="rounded-full bg-rose-400 shrink-0"
            style={{ width: '0.7vh', height: '0.7vh' }}
          />
        </div>
      </div>

      {/* 5 High-Contrast Single-Row Lane Gold Badges (NO + / - signs) */}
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
              minWidth: '6.6vh',
              padding: '0.32vh 0.7vh',
              backgroundColor: 'rgba(5, 8, 14, 0.98)',
              boxShadow: '0 2px 10px rgba(0, 0, 0, 0.98)',
              borderColor: blueLeads
                ? 'rgba(96, 200, 255, 0.95)'
                : redLeads
                ? 'rgba(255, 107, 129, 0.95)'
                : 'rgba(148, 163, 184, 0.65)',
              borderWidth: '1.5px',
              borderStyle: 'solid',
            }}
            className="rounded-md flex items-center justify-center whitespace-nowrap"
          >
            <span
              style={{
                fontSize: '1.22vh',
                color: blueLeads ? '#60C8FF' : redLeads ? '#FF6B81' : '#CBD5E1',
                textShadow: '0 1px 2px #000',
              }}
              className="font-black tabular-nums tracking-tight leading-none"
            >
              {blueLeads ? '◀ ' : ''}
              {fmtAbsGold(lane.diff)}
              {redLeads ? ' ▶' : ''}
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
            backgroundColor: 'rgba(6, 9, 15, 0.95)',
          }}
          className="px-3 py-1 rounded-full border border-hextech-gold font-bold text-hextech-goldLight whitespace-nowrap shadow-xl"
        >
          {t.tabOverlay.previewBanner}
        </div>
      )}
    </div>
  );
};
