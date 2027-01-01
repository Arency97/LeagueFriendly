import React from 'react';
import { Eye, Lock, Minus, Square, X, FlaskConical, Wifi, WifiOff } from 'lucide-react';
import { AppSnapshot, isFlashSlotLocked } from '../shared/types';
import { getTranslations } from '../shared/i18n';

interface TitleBarProps {
  snapshot: AppSnapshot;
}

export const TitleBar: React.FC<TitleBarProps> = ({ snapshot }) => {
  const t = getTranslations(snapshot.settings.language);
  const hotkeyLabel = (snapshot.settings.overlayHotkey || 'CommandOrControl+Z').replace(
    'CommandOrControl',
    'Ctrl'
  );
  const canOpenOverlay = Boolean(
    snapshot.settings.demoMode ||
      snapshot.liveGold.isActive ||
      snapshot.lcu.phase === 'InProgress'
  );
  const flashLocked = isFlashSlotLocked(snapshot.lcu.phase, snapshot.liveGold.isActive);

  return (
    <header className="h-11 bg-obsidian-950/95 border-b border-obsidian-600/60 flex items-center justify-between px-3 drag-region shrink-0">
      <div className="flex items-center gap-2.5">
        <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-hextech-gold/25 to-hextech-cyan/20 border border-hextech-gold/60 flex items-center justify-center">
          <span className="text-xs font-extrabold tracking-tight text-hextech-cyan">LF</span>
        </div>
        <div className="flex items-baseline gap-2">
          <span className="text-sm font-bold tracking-wide text-hextech-goldLight">LeagueFriendly</span>
          <span className="text-[10px] font-bold px-1.5 py-0.2 rounded bg-hextech-gold/15 border border-hextech-gold/40 text-hextech-gold">
            v{snapshot.appVersion}
          </span>
          <span className="text-[10px] font-medium text-slate-400">Patch {snapshot.staticVersion}</span>
        </div>

        <div className="h-4 w-px bg-obsidian-600/80 mx-1" />

        <div
          className={`flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium border ${
            snapshot.lcu.connected
              ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300'
              : 'bg-obsidian-800 border-obsidian-600 text-slate-400'
          }`}
        >
          {snapshot.lcu.connected ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
          <span>
            {snapshot.lcu.connected
              ? t.titleBar.phases[snapshot.lcu.phase] || snapshot.lcu.phase
              : t.titleBar.waitingLol}
          </span>
        </div>

        {snapshot.lcu.inGameLiveApi && (
          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-hextech-cyan/15 border border-hextech-cyan/40 text-hextech-cyan">
            LIVE 2999
          </span>
        )}
      </div>

      <div className="flex items-center gap-2 no-drag">
        {/* Instant 1-click PL / EN Language Toggle */}
        <div
          className="flex items-center bg-obsidian-800/90 border border-obsidian-600 rounded-md p-0.5 gap-0.5"
          title="Polski / English"
        >
          {([
            { code: 'pl_PL' as const, label: 'PL' },
            { code: 'en_US' as const, label: 'EN' },
          ]).map((opt) => (
            <button
              key={opt.code}
              onClick={() => void window.leagueFriendly.updateSettings({ language: opt.code })}
              className={`px-2 py-0.5 rounded text-[10px] font-extrabold transition ${
                snapshot.settings.language === opt.code
                  ? 'bg-hextech-cyan text-obsidian-950 shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Instant 1-click Flash D / F Toggle (locked after Champ Select) */}
        <div
          className={`flex items-center bg-obsidian-800/90 border border-obsidian-600 rounded-md p-0.5 gap-0.5 ${
            flashLocked ? 'opacity-65' : ''
          }`}
          title={flashLocked ? t.titleBar.flashLockedTooltip : t.titleBar.flashTooltip}
        >
          <span className="flex items-center text-[10px] font-semibold text-slate-400 px-1.5">
            Flash
            {flashLocked && <Lock className="w-2.5 h-2.5 text-slate-500 ml-1" />}
          </span>
          {(['D', 'F'] as const).map((key) => (
            <button
              key={key}
              disabled={flashLocked}
              onClick={() => {
                if (flashLocked) return;
                void window.leagueFriendly.updateSettings({ flashSlot: key });
              }}
              className={`px-2 py-0.5 rounded text-[10px] font-extrabold transition ${
                flashLocked ? 'opacity-50 cursor-not-allowed' : ''
              } ${
                snapshot.settings.flashSlot === key
                  ? 'bg-hextech-gold text-obsidian-950 shadow'
                  : flashLocked
                  ? 'text-slate-500'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {key}
            </button>
          ))}
        </div>

        <button
          onClick={() => void window.leagueFriendly.toggleDemoMode(!snapshot.settings.demoMode)}
          title={t.titleBar.demoTooltip}
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold transition border ${
            snapshot.settings.demoMode
              ? 'bg-hextech-gold/20 border-hextech-gold/60 text-hextech-goldLight'
              : 'bg-obsidian-800/80 border-obsidian-600 text-slate-300 hover:border-hextech-gold/40'
          }`}
        >
          <FlaskConical className="w-3.5 h-3.5" />
          <span>Demo</span>
        </button>

        <button
          onClick={() => void window.leagueFriendly.toggleOverlay()}
          disabled={!canOpenOverlay}
          title={
            canOpenOverlay
              ? t.titleBar.overlayOpenTooltip(hotkeyLabel)
              : t.titleBar.overlayDisabledTooltip
          }
          className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-medium border transition ${
            canOpenOverlay
              ? 'bg-obsidian-800/80 border-obsidian-600 text-slate-300 hover:border-hextech-cyan/50 hover:text-hextech-cyan'
              : 'bg-obsidian-900/60 border-obsidian-700 text-slate-500 opacity-55 cursor-not-allowed'
          }`}
        >
          <Eye className="w-3.5 h-3.5" />
          <span>{hotkeyLabel}</span>
        </button>

        <div className="h-4 w-px bg-obsidian-600/80 mx-0.5" />

        <button
          onClick={() => window.leagueFriendly.windowAction('minimize')}
          className="p-1.5 rounded hover:bg-obsidian-700 text-slate-400 hover:text-white transition"
          title={t.titleBar.minimize}
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={() => window.leagueFriendly.windowAction('maximize')}
          className="p-1.5 rounded hover:bg-obsidian-700 text-slate-400 hover:text-white transition"
          title={t.titleBar.maximize}
        >
          <Square className="w-3 h-3" />
        </button>
        <button
          onClick={() => window.leagueFriendly.windowAction('hide')}
          className="p-1.5 rounded hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 transition"
          title={t.titleBar.hideToTray}
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
};
