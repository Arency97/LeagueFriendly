import React, { useEffect, useState } from 'react';
import { X, Users, Sparkles, Flame } from 'lucide-react';
import { AppSnapshot, RoleKey, StaticGameData } from '../shared/types';
import { LobbyView } from '../components/LobbyView';
import { BuildPanel } from '../components/BuildPanel';
import { MetaView } from '../components/MetaView';

interface InGameOverlayProps {
  snapshot: AppSnapshot | null;
  staticData: StaticGameData | null;
}

type OverlayTab = 'lobby' | 'build' | 'meta';

export const InGameOverlay: React.FC<InGameOverlayProps> = ({ snapshot, staticData }) => {
  const [tab, setTab] = useState<OverlayTab>('lobby');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        void window.leagueFriendly.toggleOverlay(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  if (!snapshot) return null;

  const hotkeyLabel = (snapshot.settings.overlayHotkey || 'CommandOrControl+Z').replace(
    'CommandOrControl',
    'Ctrl'
  );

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

  return (
    <div className="h-screen w-screen p-2 bg-transparent">
      <div className="h-full w-full lf-glass rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Draggable header */}
        <header className="h-11 px-4 border-b border-obsidian-600/70 flex items-center justify-between drag-region shrink-0">
          <div className="flex items-center gap-3">
            <span className="text-xs font-extrabold tracking-wide text-hextech-goldLight">
              LeagueFriendly Overlay
            </span>
            <div className="flex items-center gap-1 no-drag">
              {[
                { id: 'lobby' as const, label: 'Lobby & Złoto', icon: <Users className="w-3.5 h-3.5" /> },
                { id: 'build' as const, label: 'Build & Runy', icon: <Sparkles className="w-3.5 h-3.5" /> },
                { id: 'meta' as const, label: 'Meta', icon: <Flame className="w-3.5 h-3.5" /> },
              ].map((item) => (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold transition border ${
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

          <div className="flex items-center gap-2 no-drag">
            <span className="text-[10px] text-slate-400 px-2 py-0.5 rounded bg-obsidian-900 border border-obsidian-600">
              {hotkeyLabel} / ESC — ukryj
            </span>
            <button
              onClick={() => void window.leagueFriendly.toggleOverlay(false)}
              className="p-1 rounded-lg hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-4">
          {tab === 'lobby' && (
            <LobbyView
              lobby={snapshot.lobby}
              liveGold={snapshot.liveGold}
              staticData={staticData}
              compact
              onInspectChampion={async (id, r) => {
                await window.leagueFriendly.getChampionBuild(id, r);
                setTab('build');
              }}
            />
          )}
          {tab === 'build' && (
            <BuildPanel
              build={snapshot.activeBuild}
              staticData={staticData}
              flashSlot={snapshot.settings.flashSlot}
              importStatus={snapshot.importStatus}
              compact
              onImport={handleImport}
            />
          )}
          {tab === 'meta' && (
            <MetaView
              staticData={staticData}
              activeBuild={snapshot.activeBuild}
              flashSlot={snapshot.settings.flashSlot}
              importStatus={snapshot.importStatus}
              compact
              onSelectBuild={async (id, r, force) => {
                await window.leagueFriendly.getChampionBuild(id, r, force);
                setTab('build');
              }}
              onImport={handleImport}
            />
          )}
        </div>
      </div>
    </div>
  );
};
