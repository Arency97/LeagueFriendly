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
  const rowGap = settings.tabOverlayRowGap || 7.1;

  const isPreviewSample = tabOverlay.preview && liveGold.lanes.length === 0;
  const displayBlueTotal = isPreviewSample ? 18500 : liveGold.blueTotalGold;
  const displayRedTotal = isPreviewSample ? 17500 : liveGold.redTotalGold;
  const displayTotalDiff = isPreviewSample ? 1000 : liveGold.totalDiff;
  const displayLanes = isPreviewSample
    ? [1200, -450, 850, -900, 300].map((diff, slot) => ({ slot, diff }))
    : liveGold.lanes;

  // LoL Tab scoreboard ALWAYS puts ORDER on the left and CHAOS on the right,
  // while coloring YOUR team Sky Blue and ENEMY team Rose Red.
  const leftIsAlly = isPreviewSample ? true : liveGold.localPlayerTeam !== 'CHAOS';
  const leftLeads = displayTotalDiff > 0;
  const rightLeads = displayTotalDiff < 0;
  const leadingIsAlly = (leftLeads && leftIsAlly) || (rightLeads && !leftIsAlly);
  const leadingIsEnemy = (leftLeads && !leftIsAlly) || (rightLeads && leftIsAlly);

  return (
    <div className="h-screen w-screen bg-transparent pointer-events-none overflow-hidden relative">
      {/* Top Team Item-Gold Header (Left = ORDER, Right = CHAOS; Ally = Blue, Enemy = Red) */}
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
            className={`rounded-full shrink-0 ${leftIsAlly ? 'bg-sky-400' : 'bg-rose-400'}`}
            style={{ width: '0.7vh', height: '0.7vh' }}
          />
          <span
            className={`font-extrabold tabular-nums ${leftIsAlly ? 'text-sky-300' : 'text-rose-300'}`}
            style={{ textShadow: '0 1px 2px #000' }}
          >
            {fmtGold(displayBlueTotal)}
          </span>
        </div>

        <div
          className={`flex items-center rounded border-[1.5px] ${
            leadingIsAlly
              ? 'border-sky-400/90 bg-sky-950/90'
              : leadingIsEnemy
              ? 'border-rose-400/90 bg-rose-950/90'
              : 'border-slate-500/70 bg-obsidian-900'
          }`}
          style={{ gap: '0.4vh', padding: '0.18vh 0.75vh' }}
        >
          <Coins className="text-hextech-gold shrink-0" style={{ width: '1.15vh', height: '1.15vh' }} />
          <span
            className={`font-extrabold tabular-nums ${
              leadingIsAlly
                ? 'text-sky-200'
                : leadingIsEnemy
                ? 'text-rose-200'
                : 'text-slate-200'
            }`}
            style={{ textShadow: '0 1px 2px #000' }}
          >
            {leftLeads ? '◀ ' : ''}
            {fmtAbsGold(displayTotalDiff)}
            {rightLeads ? ' ▶' : ''}
          </span>
        </div>

        <div className="flex items-center" style={{ gap: '0.45vh' }}>
          <span
            className={`font-extrabold tabular-nums ${leftIsAlly ? 'text-rose-300' : 'text-sky-300'}`}
            style={{ textShadow: '0 1px 2px #000' }}
          >
            {fmtGold(displayRedTotal)}
          </span>
          <span
            className={`rounded-full shrink-0 ${leftIsAlly ? 'bg-rose-400' : 'bg-sky-400'}`}
            style={{ width: '0.7vh', height: '0.7vh' }}
          />
        </div>
      </div>

      {/* 5 High-Contrast Single-Row Lane Gold Badges (positioned cleanly above left trinket, left of center divider) */}
      {displayLanes.map((lane) => {
        const lLeads = lane.diff > 0;
        const rLeads = lane.diff < 0;
        const allyLeads = (lLeads && leftIsAlly) || (rLeads && !leftIsAlly);
        const enemyLeads = (lLeads && !leftIsAlly) || (rLeads && leftIsAlly);
        const topVh = 30.1 + lane.slot * rowGap;
        return (
          <div
            key={lane.slot}
            style={{
              position: 'fixed',
              left: 'calc(50% - 0.35vh)',
              top: `calc(${topVh}vh + ${offsetY}px)`,
              transform: `translate(-100%, -50%) scale(${scale})`,
              transformOrigin: 'right center',
              minWidth: '4.9vh',
              padding: '0.18vh 0.45vh',
              backgroundColor: 'rgba(5, 8, 14, 0.96)',
              boxShadow: '0 2px 8px rgba(0, 0, 0, 0.95)',
              borderColor: allyLeads
                ? 'rgba(96, 200, 255, 0.95)'
                : enemyLeads
                ? 'rgba(255, 107, 129, 0.95)'
                : 'rgba(148, 163, 184, 0.65)',
              borderWidth: '1px',
              borderStyle: 'solid',
            }}
            className="rounded-md flex items-center justify-center whitespace-nowrap"
          >
            <span
              style={{
                fontSize: '0.98vh',
                color: allyLeads ? '#60C8FF' : enemyLeads ? '#FF6B81' : '#CBD5E1',
                textShadow: '0 1px 2px #000',
              }}
              className="font-black tabular-nums tracking-tight leading-none"
            >
              {lLeads ? '◀ ' : ''}
              {fmtAbsGold(lane.diff)}
              {rLeads ? ' ▶' : ''}
            </span>
          </div>
        );
      })}

      {tabOverlay.preview && (
        <div
          style={{
            position: 'fixed',
            left: '50%',
            top: `calc(${30.1 + 5 * rowGap + 2.5}vh + ${offsetY}px)`,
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
