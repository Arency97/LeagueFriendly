import React, { useState } from 'react';
import { Users, Flame, History, Settings } from 'lucide-react';
import { AppSettings, AppSnapshot, isFlashSlotLocked, RoleKey, StaticGameData } from '../shared/types';
import { getTranslations } from '../shared/i18n';
import { TitleBar } from '../components/TitleBar';
import { LobbyView } from '../components/LobbyView';
import { MetaView } from '../components/MetaView';
import { AfterGameView } from '../components/AfterGameView';
import { SettingsView } from '../components/SettingsView';
import { StickyMatchBar } from '../components/StickyMatchBar';

interface MainAppProps {
  snapshot: AppSnapshot | null;
  staticData: StaticGameData | null;
}

type NavTab = 'lobby' | 'meta' | 'after' | 'settings';

export const MainApp: React.FC<MainAppProps> = ({ snapshot, staticData }) => {
  const [tab, setTab] = useState<NavTab>('lobby');

  if (!snapshot) {
    return (
      <div className="h-screen w-screen bg-obsidian-900 flex items-center justify-center text-hextech-goldLight text-sm font-semibold">
        Starting LeagueFriendly...
      </div>
    );
  }

  const lang = snapshot.settings.language;
  const t = getTranslations(lang);
  const flashLocked = isFlashSlotLocked(snapshot.lcu.phase, snapshot.liveGold.isActive);
  const myAssignedRole: RoleKey | undefined =
    snapshot.liveGold.isActive && snapshot.liveGold.activePlayerRole
      ? snapshot.liveGold.activePlayerRole
      : snapshot.lobby.allies.length > 0
      ? snapshot.lobby.myRole
      : undefined;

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

  const handleInspectChampion = async (championId: number, role: RoleKey) => {
    await window.leagueFriendly.getChampionBuild(championId, role);
    setTab('meta');
  };

  const handleUpdateSettings = async (partial: Partial<AppSettings>) => {
    await window.leagueFriendly.updateSettings(partial);
  };

  const navItems: { id: NavTab; label: string; icon: React.ReactNode }[] = [
    { id: 'lobby', label: t.nav.lobby, icon: <Users className="w-4 h-4" /> },
    { id: 'meta', label: t.nav.meta, icon: <Flame className="w-4 h-4" /> },
    { id: 'after', label: t.nav.after, icon: <History className="w-4 h-4" /> },
    { id: 'settings', label: t.nav.settings, icon: <Settings className="w-4 h-4" /> },
  ];

  return (
    <div className="h-screen w-screen bg-obsidian-900 text-slate-100 flex flex-col border border-obsidian-600/70">
      <TitleBar snapshot={snapshot} />

      <div className="flex flex-1 min-h-0">
        {/* Sidebar */}
        <aside className="w-52 bg-obsidian-950/75 border-r border-obsidian-600/50 p-3 flex flex-col justify-between shrink-0">
          <nav className="space-y-1.5">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-bold transition border ${
                  tab === item.id
                    ? 'bg-hextech-gold/15 border-hextech-gold/55 text-hextech-goldLight shadow-gold'
                    : 'bg-transparent border-transparent text-slate-400 hover:bg-obsidian-800 hover:text-slate-100'
                }`}
              >
                <span className={tab === item.id ? 'text-hextech-cyan' : ''}>{item.icon}</span>
                <span>{item.label}</span>
              </button>
            ))}
          </nav>

          <div className="rounded-xl bg-obsidian-850/80 border border-obsidian-600/50 p-3 space-y-1.5 text-[11px]">
            <div className="font-bold text-hextech-gold">{t.nav.tipsTitle}</div>
            <div className="text-slate-400 leading-snug">
              <strong className="text-slate-200">Ctrl + Z</strong> — {t.nav.tipOverlay}
            </div>
            <div className="text-slate-400 leading-snug">
              <strong className="text-slate-200">Tab</strong> — {t.nav.tipTab}
            </div>
          </div>
        </aside>

        {/* Main Content Column */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          <StickyMatchBar
            snapshot={snapshot}
            staticData={staticData}
            onOpenBuild={(id, r) => void handleInspectChampion(id, r)}
          />
          <main className="flex-1 overflow-y-auto p-5 bg-[radial-gradient(ellipse_at_top_right,rgba(10,200,185,0.06),transparent_45%),radial-gradient(ellipse_at_bottom_left,rgba(200,170,110,0.05),transparent_50%)]">
            {tab === 'lobby' && (
              <LobbyView
                lobby={snapshot.lobby}
                liveGold={snapshot.liveGold}
                staticData={staticData}
                language={lang}
                onInspectChampion={(id, r) => void handleInspectChampion(id, r)}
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
                preferredRole={myAssignedRole}
                onSelectBuild={async (id, r, force) => {
                  await window.leagueFriendly.getChampionBuild(id, r, force);
                }}
                onClearBuild={() => window.leagueFriendly.clearActiveBuild()}
                onImport={handleImport}
              />
            )}
            {tab === 'after' && (
              <AfterGameView
                history={snapshot.afterGameHistory}
                staticData={staticData}
                language={lang}
              />
            )}
            {tab === 'settings' && (
              <SettingsView
                settings={snapshot.settings}
                flashLocked={flashLocked}
                onUpdate={handleUpdateSettings}
              />
            )}
          </main>
        </div>
      </div>
    </div>
  );
};
