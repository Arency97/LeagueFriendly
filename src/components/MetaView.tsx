import React, { useEffect, useMemo, useRef, useState } from 'react';
import { RefreshCw, Search, ArrowUpDown } from 'lucide-react';
import { ChampionBuild, ImportStatus, LiveGameGoldState, MetaTierEntry, RoleKey, StaticGameData } from '../shared/types';
import { AppLang, getTranslations } from '../shared/i18n';
import { IconImg } from './IconImg';
import { BuildPanel } from './BuildPanel';

interface MetaViewProps {
  staticData: StaticGameData | null;
  activeBuild: ChampionBuild | null;
  flashSlot: 'D' | 'F';
  flashLocked?: boolean;
  importStatus: ImportStatus | null;
  liveGold?: LiveGameGoldState | null;
  language?: AppLang;
  compact?: boolean;
  preferredRole?: RoleKey;
  onSelectBuild: (championId: number, role: RoleKey, forceRefresh?: boolean) => Promise<void>;
  onClearBuild?: () => Promise<void>;
  onImport: (type: 'all' | 'runes' | 'spells' | 'items', championId: number, role: RoleKey) => Promise<void>;
}

const ROLES: { key: RoleKey; label: string }[] = [
  { key: 'top', label: 'Top' },
  { key: 'jungle', label: 'Jungle' },
  { key: 'mid', label: 'Mid' },
  { key: 'adc', label: 'ADC' },
  { key: 'support', label: 'Support' },
  { key: 'aram', label: 'ARAM' },
];

const TIER_ORDER: Record<string, number> = {
  'S+': 0,
  S: 1,
  A: 2,
  B: 3,
  C: 4,
  D: 5,
};

const TIER_BADGE: Record<string, string> = {
  'S+': 'bg-hextech-gold/20 text-hextech-goldLight border-hextech-gold/60',
  S: 'bg-hextech-cyan/15 text-hextech-cyan border-hextech-cyan/50',
  A: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
  B: 'bg-sky-500/15 text-sky-300 border-sky-500/40',
  C: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
  D: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
};

type SortKey = 'tier' | 'winRate' | 'pickRate' | 'banRate';

export const MetaView: React.FC<MetaViewProps> = ({
  staticData,
  activeBuild,
  flashSlot,
  flashLocked = false,
  importStatus,
  liveGold,
  language = 'pl_PL',
  compact = false,
  preferredRole,
  onSelectBuild,
  onClearBuild,
  onImport,
}) => {
  const t = getTranslations(language);
  const [role, setRole] = useState<RoleKey>(preferredRole || 'mid');
  const lastAutoRole = useRef<RoleKey | undefined>(preferredRole);

  useEffect(() => {
    if (preferredRole && preferredRole !== lastAutoRole.current) {
      lastAutoRole.current = preferredRole;
      setRole(preferredRole);
    }
  }, [preferredRole]);
  const [entries, setEntries] = useState<MetaTierEntry[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [loadingBuild, setLoadingBuild] = useState(false);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortKey>('tier');
  const [sortAsc, setSortAsc] = useState(true);

  const loadRole = async (targetRole: RoleKey, forceRefresh = false) => {
    setLoadingList(true);
    try {
      const list = await window.leagueFriendly.getMetaTierList(targetRole, forceRefresh);
      setEntries(list);
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    void loadRole(role);
  }, [role]);

  const handleSort = (key: SortKey) => {
    if (sortBy === key) {
      setSortAsc(!sortAsc);
    } else {
      setSortBy(key);
      setSortAsc(key === 'tier');
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = entries.filter((e) => {
      if (!q) return true;
      const name = staticData?.champions[e.championId]?.name.toLowerCase() || '';
      return name.includes(q);
    });

    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'tier') {
        cmp = (TIER_ORDER[a.tier] ?? 9) - (TIER_ORDER[b.tier] ?? 9) || a.rank - b.rank;
      } else {
        cmp = a[sortBy] - b[sortBy];
      }
      return sortAsc ? cmp : -cmp;
    });
  }, [entries, search, sortBy, sortAsc, staticData]);

  const handleSelectChamp = async (champId: number, targetRole: RoleKey, forceRefresh = false) => {
    setLoadingBuild(true);
    try {
      await onSelectBuild(champId, targetRole, forceRefresh);
    } finally {
      setLoadingBuild(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Role Tabs & Search */}
      <div className="lf-card rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 flex-wrap">
          {ROLES.map((r) => (
            <button
              key={r.key}
              onClick={() => setRole(r.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition border ${
                role === r.key
                  ? 'bg-hextech-gold/20 border-hextech-gold/60 text-hextech-goldLight'
                  : 'bg-obsidian-800/70 border-obsidian-600 text-slate-400 hover:text-slate-200'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t.meta.searchPlaceholder}
              className="pl-8 pr-3 py-1.5 rounded-lg bg-obsidian-900 border border-obsidian-600 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-hextech-cyan/60 w-44"
            />
          </div>
          <button
            onClick={() => void loadRole(role, true)}
            disabled={loadingList}
            className="p-1.5 rounded-lg bg-obsidian-800 border border-obsidian-600 text-slate-300 hover:text-hextech-cyan hover:border-hextech-cyan/50 transition disabled:opacity-50"
            title={t.meta.refreshTooltip}
          >
            <RefreshCw className={`w-4 h-4 ${loadingList ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Selected Build Preview */}
      {!compact && activeBuild && (
        <BuildPanel
          build={activeBuild}
          staticData={staticData}
          flashSlot={flashSlot}
          flashLocked={flashLocked}
          importStatus={importStatus}
          liveGold={liveGold}
          language={language}
          loading={loadingBuild}
          onRefresh={() => void handleSelectChamp(activeBuild.championId, activeBuild.role, true)}
          onClose={onClearBuild ? () => void onClearBuild() : undefined}
          onImport={onImport}
        />
      )}

      {/* Meta Tier Table */}
      <div className="lf-card rounded-xl overflow-hidden">
        <div className="grid grid-cols-12 px-4 py-2.5 bg-obsidian-900/90 border-b border-obsidian-600/70 text-[11px] font-bold uppercase tracking-wider text-slate-400">
          <div className="col-span-1">#</div>
          <div className="col-span-4">{t.meta.colChamp}</div>
          <button
            onClick={() => handleSort('tier')}
            className="col-span-2 flex items-center gap-1 hover:text-hextech-goldLight text-left"
          >
            {t.meta.colTier} <ArrowUpDown className="w-3 h-3" />
          </button>
          <button
            onClick={() => handleSort('winRate')}
            className="col-span-2 flex items-center gap-1 hover:text-hextech-goldLight text-left"
          >
            {t.meta.colWinRate} <ArrowUpDown className="w-3 h-3" />
          </button>
          <button
            onClick={() => handleSort('pickRate')}
            className="col-span-1 flex items-center gap-1 hover:text-hextech-goldLight text-left"
          >
            {t.meta.colPick} <ArrowUpDown className="w-3 h-3" />
          </button>
          <button
            onClick={() => handleSort('banRate')}
            className="col-span-2 flex items-center gap-1 hover:text-hextech-goldLight justify-end"
          >
            {t.meta.colBan} <ArrowUpDown className="w-3 h-3" />
          </button>
        </div>

        <div
          className={`divide-y divide-obsidian-600/40 overflow-y-auto ${
            compact
              ? 'max-h-[420px]'
              : activeBuild
              ? 'max-h-[380px]'
              : 'max-h-[calc(100vh-215px)]'
          }`}
        >
          {loadingList ? (
            <div className="p-8 text-center text-xs text-slate-400">
              {t.meta.loadingRole(role.toUpperCase())}
            </div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">{t.meta.noResults}</div>
          ) : (
            filtered.map((entry) => {
              const champ = staticData?.champions[entry.championId];
              const isSelected = activeBuild?.championId === entry.championId && activeBuild?.role === entry.role;
              return (
                <button
                  key={`${entry.championId}-${entry.role}`}
                  onClick={() => void handleSelectChamp(entry.championId, entry.role)}
                  className={`w-full grid grid-cols-12 items-center px-4 py-2 text-left text-xs transition ${
                    isSelected
                      ? 'bg-hextech-gold/15 border-l-2 border-hextech-gold'
                      : 'hover:bg-obsidian-750/80'
                  }`}
                >
                  <div className="col-span-1 text-slate-500 font-semibold tabular-nums">{entry.rank}</div>
                  <div className="col-span-4 flex items-center gap-2.5 min-w-0">
                    <IconImg
                      src={champ?.iconUrl}
                      alt={champ?.name || ''}
                      className="w-7 h-7"
                      rounded="rounded-lg border border-obsidian-500"
                    />
                    <span className="font-bold text-slate-100 truncate">
                      {champ?.name || `#${entry.championId}`}
                    </span>
                  </div>
                  <div className="col-span-2">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold border ${TIER_BADGE[entry.tier] || TIER_BADGE.B}`}>
                      {entry.tier}
                    </span>
                  </div>
                  <div className={`col-span-2 font-bold tabular-nums ${entry.winRate >= 51.5 ? 'text-emerald-300' : entry.winRate < 49 ? 'text-rose-300' : 'text-slate-200'}`}>
                    {entry.winRate.toFixed(1)}%
                  </div>
                  <div className="col-span-1 text-slate-300 tabular-nums">
                    {entry.pickRate > 0 ? `${entry.pickRate.toFixed(1)}%` : '—'}
                  </div>
                  <div className="col-span-2 text-right text-amber-300 tabular-nums font-medium">
                    {entry.banRate > 0 ? `${entry.banRate.toFixed(1)}%` : '—'}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
