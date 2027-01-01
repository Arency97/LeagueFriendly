import React, { useEffect, useRef, useState } from 'react';
import { X, Users, Sparkles, Flame, Lock } from 'lucide-react';
import { AppSnapshot, isFlashSlotLocked, RoleKey, StaticGameData } from '../shared/types';
import { LobbyView } from '../components/LobbyView';
import { BuildPanel } from '../components/BuildPanel';
import { MetaView } from '../components/MetaView';
import { StickyMatchBar } from '../components/StickyMatchBar';
import { getTranslations } from '../shared/i18n';

interface InGameOverlayProps {
  snapshot: AppSnapshot | null;
  staticData: StaticGameData | null;
}

type OverlayTab = 'lobby' | 'build' | 'meta';

const SIZE_PRESETS: { label: string; width: number; height: number }[] = [
  { label: 'S', width: 900, height: 640 },
  { label: 'M', width: 1080, height: 820 },
  { label: 'L', width: 1280, height: 920 },
];

export const InGameOverlay: React.FC<InGameOverlayProps> = ({ snapshot, staticData }) => {
  const [tab, setTab] = useState<OverlayTab>('lobby');
  const resizeState = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    startW: number;
    startH: number;
    raf: number;
  }>({ active: false, startX: 0, startY: 0, startW: 1080, startH: 820, raf: 0 });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        void window.leagueFriendly.toggleOverlay(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!resizeState.current.active) return;
      const st = resizeState.current;
      const nextW = Math.max(760, Math.min(1920, Math.round(st.startW + (e.screenX - st.startX))));
      const nextH = Math.max(520, Math.min(1200, Math.round(st.startH + (e.screenY - st.startY))));
      if (st.raf) cancelAnimationFrame(st.raf);
      st.raf = requestAnimationFrame(() => {
        void window.leagueFriendly.resizeOverlay(nextW, nextH);
      });
    };
    const onUp = () => {
      resizeState.current.active = false;
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, []);

  if (!snapshot) return null;

  const lang = snapshot.settings.language;
  const t = getTranslations(lang);
  const hotkeyLabel = (snapshot.settings.overlayHotkey || 'CommandOrControl+Z').replace(
    'CommandOrControl',
    'Ctrl'
  );
  const curW = snapshot.settings.overlayWidth || 1080;
  const curH = snapshot.settings.overlayHeight || 820;
  const flashLocked = isFlashSlotLocked(snapshot.lcu.phase, snapshot.liveGold.isActive);

  const handleImport = async (
    type: 'all' | 'runes' | 'spells' | 'items',
    championId: number,
    role: RoleKey
  ) => {
    if (type === 'all') await window.leagueFriendly.importAll(championId, role);
    else if (type === 'runes') await window.leagueFriendly.importRunes(championId, role);
    else if (type === 'spells') await window.leagueFriendly.importSpells(championId, role);
    else await window.leagueFriendly.importItemSet(championId, role);
  };

  const startResize = (e: React.MouseEvent) => {
    e.preventDefault();
    resizeState.current = {
      active: true,
      startX: e.screenX,
      startY: e.screenY,
      startW: window.outerWidth || curW,
      startH: window.outerHeight || curH,
      raf: 0,
    };
  };

  return (
    <div className="h-screen w-screen p-1.5 bg-transparent">
      <div className="h-full w-full lf-glass rounded-2xl shadow-2xl flex flex-col overflow-hidden relative">
        {/* Draggable header */}
        <header className="h-10 px-3.5 border-b border-obsidian-600/70 flex items-center justify-between drag-region shrink-0 gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-xs font-extrabold tracking-wide text-hextech-goldLight shrink-0">
              LeagueFriendly
            </span>
            <div className="flex items-center gap-1 no-drag">
              {[
                { id: 'lobby' as const, label: t.overlay.tabLobby, icon: <Users className="w-3.5 h-3.5" /> },
                { id: 'build' as const, label: t.overlay.tabBuild, icon: <Sparkles className="w-3.5 h-3.5" /> },
                { id: 'meta' as const, label: t.overlay.tabMeta, icon: <Flame className="w-3.5 h-3.5" /> },
              ].map((item) => (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold transition border whitespace-nowrap ${
                    tab === item.id
                      ? 'bg-hextech-cyan/20 border-hextech-cyan/60 text-hextech-cyan'
                      : 'bg-obsidian-800/60 border-transparent text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2 no-drag shrink-0">
            {/* Quick Flash D/F Toggle (locked after Champ Select) */}
            <div
              className={`flex items-center bg-obsidian-900 border border-obsidian-600 rounded p-0.5 gap-0.5 ${
                flashLocked ? 'opacity-65' : ''
              }`}
              title={flashLocked ? t.titleBar.flashLockedTooltip : t.overlay.flashTooltip}
            >
              <span className="flex items-center text-[9px] text-slate-400 px-1 font-semibold">
                F
                {flashLocked && <Lock className="w-2.5 h-2.5 text-slate-500 ml-0.5" />}
              </span>
              {(['D', 'F'] as const).map((key) => (
                <button
                  key={key}
                  disabled={flashLocked}
                  onClick={() => {
                    if (flashLocked) return;
                    void window.leagueFriendly.updateSettings({ flashSlot: key });
                  }}
                  className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold transition ${
                    flashLocked ? 'opacity-50 cursor-not-allowed' : ''
                  } ${
                    snapshot.settings.flashSlot === key
                      ? 'bg-hextech-gold text-obsidian-950'
                      : flashLocked
                      ? 'text-slate-500'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {key}
                </button>
              ))}
            </div>

            {/* Quick Size Presets S / M / L */}
            <div
              className="flex items-center bg-obsidian-900 border border-obsidian-600 rounded p-0.5 gap-0.5"
              title={t.overlay.sizeTooltip}
            >
              {SIZE_PRESETS.map((p) => {
                const active = Math.abs(curW - p.width) < 30 && Math.abs(curH - p.height) < 30;
                return (
                  <button
                    key={p.label}
                    onClick={() => void window.leagueFriendly.resizeOverlay(p.width, p.height)}
                    className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold transition ${
                      active
                        ? 'bg-hextech-cyan/25 text-hextech-cyan border border-hextech-cyan/50'
                        : 'text-slate-400 hover:text-white border border-transparent'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>

            <span className="text-[10px] text-slate-400 px-2 py-0.5 rounded bg-obsidian-900 border border-obsidian-600 hidden sm:inline">
              {hotkeyLabel} / ESC
            </span>
            <button
              onClick={() => void window.leagueFriendly.toggleOverlay(false)}
              className="p-1 rounded-lg hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 transition"
              title={t.overlay.hideTooltip}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        <StickyMatchBar
          snapshot={snapshot}
          staticData={staticData}
          compact
          onOpenBuild={async (id, r) => {
            await window.leagueFriendly.getChampionBuild(id, r);
            setTab('build');
          }}
        />

        <div className="flex-1 overflow-y-auto p-3">
          {tab === 'lobby' && (
            <LobbyView
              lobby={snapshot.lobby}
              liveGold={snapshot.liveGold}
              staticData={staticData}
              language={lang}
              compact
              onInspectChampion={async (id, r) => {
                await window.leagueFriendly.getChampionBuild(id, r);
                setTab('build');
              }}
            />
          )}
          {tab === 'build' && (
            <BuildPanel
              build={snapshot.activeBuild ?? snapshot.myMatchBuild}
              staticData={staticData}
              flashSlot={snapshot.settings.flashSlot}
              flashLocked={flashLocked}
              importStatus={snapshot.importStatus}
              liveGold={snapshot.liveGold}
              language={lang}
              compact
              onImport={handleImport}
            />
          )}
          {tab === 'meta' && (
            <MetaView
              staticData={staticData}
              activeBuild={snapshot.activeBuild}
              flashSlot={snapshot.settings.flashSlot}
              flashLocked={flashLocked}
              importStatus={snapshot.importStatus}
              liveGold={snapshot.liveGold}
              language={lang}
              compact
              onSelectBuild={async (id, r, force) => {
                await window.leagueFriendly.getChampionBuild(id, r, force);
                setTab('build');
              }}
              onImport={handleImport}
            />
          )}
        </div>

        {/* Bottom-right drag resize grip */}
        <div
          onMouseDown={startResize}
          title={t.overlay.resizeGripTooltip}
          className="no-drag absolute bottom-1 right-1 w-4 h-4 cursor-nwse-resize flex items-end justify-end p-0.5 opacity-60 hover:opacity-100 transition"
        >
          <svg width="10" height="10" viewBox="0 0 10 10" fill="none">
            <path d="M9 1L1 9M9 5L5 9" stroke="#C8AA6E" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </div>
      </div>
    </div>
  );
};
