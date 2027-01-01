import React, { useState } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  Download,
  Lock,
  RefreshCw,
  Shield,
  Sparkles,
  ShoppingBag,
  X,
  Zap,
} from 'lucide-react';
import { ChampionBuild, ImportStatus, LiveGameGoldState, RoleKey, StaticGameData } from '../shared/types';
import { AppLang, getTranslations } from '../shared/i18n';
import { IconImg } from './IconImg';

interface BuildPanelProps {
  build: ChampionBuild | null;
  staticData: StaticGameData | null;
  flashSlot: 'D' | 'F';
  flashLocked?: boolean;
  importStatus: ImportStatus | null;
  liveGold?: LiveGameGoldState | null;
  language?: AppLang;
  compact?: boolean;
  loading?: boolean;
  onRefresh?: () => void;
  onClose?: () => void;
  onImport: (type: 'all' | 'runes' | 'spells' | 'items', championId: number, role: RoleKey) => Promise<void>;
}

const ROLE_LABELS: Record<RoleKey, string> = {
  top: 'Top',
  jungle: 'Jungle',
  mid: 'Mid',
  adc: 'ADC',
  support: 'Support',
  aram: 'ARAM',
};

const TIER_STYLES: Record<string, string> = {
  'S+': 'bg-hextech-gold/20 text-hextech-goldLight border-hextech-gold/60',
  S: 'bg-hextech-cyan/15 text-hextech-cyan border-hextech-cyan/50',
  A: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
  B: 'bg-sky-500/15 text-sky-300 border-sky-500/40',
  C: 'bg-amber-500/15 text-amber-300 border-amber-500/40',
  D: 'bg-rose-500/15 text-rose-300 border-rose-500/40',
};

const SKILL_COLORS: Record<string, string> = {
  Q: 'bg-sky-500/25 text-sky-200 border-sky-400/50',
  W: 'bg-emerald-500/25 text-emerald-200 border-emerald-400/50',
  E: 'bg-amber-500/25 text-amber-200 border-amber-400/50',
  R: 'bg-hextech-gold/30 text-hextech-goldLight border-hextech-gold/70',
};

export const BuildPanel: React.FC<BuildPanelProps> = ({
  build,
  staticData,
  flashSlot,
  flashLocked = false,
  importStatus,
  liveGold,
  language = 'pl_PL',
  compact = false,
  loading = false,
  onRefresh,
  onClose,
  onImport,
}) => {
  const t = getTranslations(language);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  if (!build || !staticData) {
    return (
      <div className="lf-card rounded-xl p-8 flex items-center justify-center text-slate-400 text-sm text-center">
        {loading || !staticData ? t.build.loading : t.build.emptyPrompt}
      </div>
    );
  }

  const champ = staticData.champions[build.championId];
  const champName = champ?.name || `#${build.championId}`;
  const primaryTree = staticData.runeTrees.find((t) => t.id === build.primaryStyleId);
  const subTree = staticData.runeTrees.find((t) => t.id === build.subStyleId);
  const selectedSet = new Set(build.selectedPerkIds);

  const handleImport = async (type: 'all' | 'runes' | 'spells' | 'items') => {
    setBusyAction(type);
    try {
      await onImport(type, build.championId, build.role);
    } finally {
      setBusyAction(null);
    }
  };

  // Align Flash key display
  const rawSpells = build.spells.slice(0, 2);
  let orderedSpells = rawSpells;
  if (rawSpells.includes(4)) {
    const other = rawSpells.find((id) => id !== 4) ?? 14;
    orderedSpells = flashSlot === 'D' ? [4, other] : [other, 4];
  }

  return (
    <div className="space-y-3">
      {/* Header & Import Actions */}
      <div className="lf-card-gold rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="relative">
            <IconImg
              src={champ?.iconUrl}
              alt={champName}
              className={compact ? 'w-12 h-12' : 'w-16 h-16'}
              rounded="rounded-xl border-2 border-hextech-gold/60"
            />
            <span
              className={`absolute -bottom-1.5 -right-1.5 px-1.5 py-0.5 text-[10px] font-extrabold rounded border ${
                TIER_STYLES[build.tier] || TIER_STYLES.B
              }`}
            >
              {build.tier}
            </span>
          </div>

          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className={`${compact ? 'text-lg' : 'text-xl'} font-extrabold text-hextech-goldLight`}>
                {champName}
              </h2>
              <span className="px-2 py-0.5 rounded bg-obsidian-700 border border-obsidian-500 text-[11px] font-semibold text-slate-200">
                {ROLE_LABELS[build.role]}
              </span>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${
                  build.source === 'u.gg'
                    ? 'bg-hextech-cyan/15 text-hextech-cyan border-hextech-cyan/40'
                    : 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                }`}
              >
                {build.source === 'u.gg' ? `u.gg LIVE • ${build.patch}` : 'Fallback'}
              </span>
            </div>

            <div className="flex items-center gap-4 mt-1.5 text-xs tabular-nums">
              <div>
                <span className="text-slate-400">Win Rate: </span>
                <span className={build.winRate >= 50 ? 'text-emerald-300 font-bold' : 'text-rose-300 font-bold'}>
                  {build.winRate.toFixed(1)}%
                </span>
              </div>
              {build.pickRate > 0 && (
                <div>
                  <span className="text-slate-400">Pick: </span>
                  <span className="text-slate-200 font-semibold">{build.pickRate.toFixed(1)}%</span>
                </div>
              )}
              {build.banRate > 0 && (
                <div>
                  <span className="text-slate-400">Ban: </span>
                  <span className="text-amber-300 font-semibold">{build.banRate.toFixed(1)}%</span>
                </div>
              )}
              {build.matches > 0 && (
                <div className="text-slate-400">
                  {build.matches.toLocaleString(t.localeCode)} {t.build.games}
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {onRefresh && (
            <button
              onClick={onRefresh}
              disabled={loading}
              className="p-2 rounded-lg bg-obsidian-800 border border-obsidian-600 text-slate-300 hover:border-hextech-cyan/50 hover:text-hextech-cyan transition disabled:opacity-50"
              title={t.build.refreshTooltip}
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          )}
          <button
            onClick={() => void handleImport('runes')}
            disabled={busyAction !== null}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-obsidian-750 border border-obsidian-500 text-slate-200 hover:border-hextech-gold/60 hover:text-hextech-goldLight transition disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5 text-hextech-gold" />
            <span>{t.build.runes}</span>
          </button>
          <button
            onClick={() => void handleImport('spells')}
            disabled={busyAction !== null}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-obsidian-750 border border-obsidian-500 text-slate-200 hover:border-hextech-cyan/60 hover:text-hextech-cyan transition disabled:opacity-50"
          >
            <Zap className="w-3.5 h-3.5 text-hextech-cyan" />
            <span>{t.build.spells}</span>
          </button>
          <button
            onClick={() => void handleImport('items')}
            disabled={busyAction !== null}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-obsidian-750 border border-obsidian-500 text-slate-200 hover:border-emerald-400/60 hover:text-emerald-300 transition disabled:opacity-50"
          >
            <ShoppingBag className="w-3.5 h-3.5 text-emerald-400" />
            <span>{t.build.shop}</span>
          </button>
          <button
            onClick={() => void handleImport('all')}
            disabled={busyAction !== null}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold bg-gradient-to-r from-hextech-goldDark to-hextech-gold text-obsidian-950 hover:brightness-110 transition disabled:opacity-50 shadow-gold"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t.build.importAll}</span>
          </button>
          {onClose && (
            <button
              onClick={onClose}
              className="p-2 rounded-lg bg-obsidian-800 border border-obsidian-600 text-slate-400 hover:border-rose-400/50 hover:text-rose-300 transition"
              title={t.build.closeBuildTooltip}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {importStatus && (
        <div
          className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium border ${
            importStatus.success
              ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
              : 'bg-rose-500/10 border-rose-500/35 text-rose-200'
          }`}
        >
          {importStatus.success ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{importStatus.message}</span>
          <span className="ml-auto text-[10px] opacity-70">
            {t.build.clientNamePrefix} LeagueFriendly: {champName}
          </span>
        </div>
      )}

      {/* Main Grid: Runes + Spells/Items/Skills */}
      <div className={`grid gap-3 ${compact ? 'grid-cols-1 lg:grid-cols-12' : 'grid-cols-1 xl:grid-cols-12'}`}>
        {/* Runes Card */}
        <div className={`lf-card rounded-xl p-4 ${compact ? 'lg:col-span-5' : 'xl:col-span-5'}`}>
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-hextech-gold">
              {t.build.runesHeader(champName)}
            </h3>
            <span className="text-[11px] text-slate-400">
              {primaryTree?.name} / {subTree?.name}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {/* Primary Tree */}
            <div className="bg-obsidian-900/60 rounded-lg p-2.5 border border-obsidian-600/50 space-y-2.5">
              <div className="flex items-center gap-2 pb-1.5 border-b border-obsidian-600/50">
                <IconImg src={primaryTree?.iconUrl} alt={primaryTree?.name || ''} className="w-5 h-5" rounded="rounded-full" />
                <span className="text-[11px] font-bold text-slate-200 truncate">{primaryTree?.name}</span>
              </div>
              {primaryTree?.slots.map((slot, sIdx) => (
                <div key={sIdx} className="flex items-center justify-around gap-1">
                  {slot.runes.map((rune) => {
                    const active = selectedSet.has(rune.id);
                    return (
                      <div
                        key={rune.id}
                        title={`${rune.name}: ${rune.shortDesc}`}
                        className={`rounded-full p-0.5 transition ${
                          active
                            ? 'ring-2 ring-hextech-gold bg-hextech-gold/15 scale-105'
                            : 'opacity-25 grayscale'
                        }`}
                      >
                        <IconImg
                          src={rune.iconUrl}
                          alt={rune.name}
                          className={sIdx === 0 ? 'w-8 h-8' : 'w-6 h-6'}
                          rounded="rounded-full"
                        />
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>

            {/* Secondary Tree + Shards */}
            <div className="flex flex-col justify-between gap-2">
              <div className="bg-obsidian-900/60 rounded-lg p-2.5 border border-obsidian-600/50 space-y-2">
                <div className="flex items-center gap-2 pb-1.5 border-b border-obsidian-600/50">
                  <IconImg src={subTree?.iconUrl} alt={subTree?.name || ''} className="w-5 h-5" rounded="rounded-full" />
                  <span className="text-[11px] font-bold text-slate-200 truncate">{subTree?.name}</span>
                </div>
                {subTree?.slots.slice(1).map((slot, sIdx) => (
                  <div key={sIdx} className="flex items-center justify-around gap-1">
                    {slot.runes.map((rune) => {
                      const active = selectedSet.has(rune.id);
                      return (
                        <div
                          key={rune.id}
                          title={`${rune.name}: ${rune.shortDesc}`}
                          className={`rounded-full p-0.5 transition ${
                            active
                              ? 'ring-2 ring-hextech-cyan bg-hextech-cyan/15'
                              : 'opacity-25 grayscale'
                          }`}
                        >
                          <IconImg src={rune.iconUrl} alt={rune.name} className="w-6 h-6" rounded="rounded-full" />
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>

              {/* Stat Shards */}
              <div className="bg-obsidian-900/60 rounded-lg px-2.5 py-2 border border-obsidian-600/50">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                  {t.build.statShards}
                </div>
                <div className="flex items-center justify-between gap-1.5">
                  {build.statShardIds.map((shardId, idx) => {
                    const shard = staticData.statShards[shardId];
                    return (
                      <div
                        key={idx}
                        title={shard?.name || `Shard ${shardId}`}
                        className="flex-1 flex items-center justify-center gap-1 bg-obsidian-800 rounded py-1 border border-obsidian-600/60"
                      >
                        <IconImg
                          src={shard?.iconUrl}
                          alt={shard?.name || String(shardId)}
                          className="w-4 h-4"
                          rounded="rounded-full"
                        />
                        <span className="text-[9px] text-slate-300 truncate max-w-[44px]">
                          {shard?.name.split(' ')[0] || shardId}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Spells, Items, Skills, Counters */}
        <div className={`space-y-3 ${compact ? 'lg:col-span-7' : 'xl:col-span-7'}`}>
          {/* Spells + Starting + Core */}
          <div className="lf-card rounded-xl p-4 grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-3">
              <div className="flex items-center justify-between gap-1 mb-2">
                <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  {t.build.spellsHeader}
                </h3>
                <div
                  className={`flex items-center bg-obsidian-900 border border-obsidian-600 rounded p-0.5 gap-0.5 ${
                    flashLocked ? 'opacity-65' : ''
                  }`}
                  title={flashLocked ? t.titleBar.flashLockedTooltip : t.build.flashTooltip}
                >
                  {flashLocked && <Lock className="w-2.5 h-2.5 text-slate-500 mx-0.5" />}
                  {(['D', 'F'] as const).map((key) => (
                    <button
                      key={key}
                      disabled={flashLocked}
                      onClick={() => {
                        if (flashLocked) return;
                        void window.leagueFriendly.updateSettings({ flashSlot: key });
                      }}
                      className={`px-1.5 py-0.2 rounded text-[9px] font-extrabold transition ${
                        flashLocked ? 'opacity-50 cursor-not-allowed' : ''
                      } ${
                        flashSlot === key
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
              </div>
              <div className="flex items-center gap-2">
                {orderedSpells.map((spellId, idx) => {
                  const sp = staticData.spells[spellId];
                  return (
                    <div key={idx} className="relative">
                      <IconImg
                        src={sp?.iconUrl}
                        alt={sp?.name || String(spellId)}
                        className="w-11 h-11"
                        rounded="rounded-lg border border-hextech-cyan/50"
                      />
                      <span className="absolute -bottom-1 -right-1 px-1 rounded bg-obsidian-950 border border-obsidian-500 text-[9px] font-extrabold text-hextech-goldLight">
                        {idx === 0 ? 'D' : 'F'}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="sm:col-span-4">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                {t.build.startingItems}
              </h3>
              <div className="flex items-center gap-1.5 flex-wrap">
                {build.startingItems.map((itemId, idx) => {
                  const it = staticData.items[itemId];
                  return (
                    <div key={idx} className="flex flex-col items-center">
                      <IconImg
                        src={it?.iconUrl}
                        alt={it?.name || String(itemId)}
                        className="w-9 h-9"
                        rounded="rounded-md border border-obsidian-500"
                        title={`${it?.name || itemId} (${it?.goldTotal || 0}g)`}
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="sm:col-span-5">
              <h3 className="text-[11px] font-bold uppercase tracking-wider text-hextech-gold mb-2">
                Core Build
              </h3>
              <div className="flex items-center gap-2 flex-wrap">
                {build.coreItems.map((itemId, idx) => {
                  const it = staticData.items[itemId];
                  return (
                    <React.Fragment key={idx}>
                      <div className="flex flex-col items-center">
                        <IconImg
                          src={it?.iconUrl}
                          alt={it?.name || String(itemId)}
                          className="w-10 h-10"
                          rounded="rounded-lg border border-hextech-gold/55"
                          title={`${it?.name || itemId} (${it?.goldTotal || 0}g)`}
                        />
                        <span className="text-[9px] text-hextech-gold/90 mt-0.5 tabular-nums">
                          {it?.goldTotal ? `${it.goldTotal}g` : ''}
                        </span>
                      </div>
                      {idx < build.coreItems.length - 1 && (
                        <span className="text-slate-500 text-xs mb-3">→</span>
                      )}
                    </React.Fragment>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Situational 4/5/6 */}
          <div className="lf-card rounded-xl p-4 grid grid-cols-3 gap-3">
            {[
              { label: t.build.item4, opts: build.fourthItemOptions },
              { label: t.build.item5, opts: build.fifthItemOptions },
              { label: t.build.item6, opts: build.sixthItemOptions },
            ].map((group) => (
              <div key={group.label}>
                <h4 className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                  {group.label}
                </h4>
                <div className="flex items-center gap-2 flex-wrap">
                  {group.opts.slice(0, 3).map((opt) => {
                    const it = staticData.items[opt.id];
                    return (
                      <div key={opt.id} className="flex flex-col items-center">
                        <IconImg
                          src={it?.iconUrl}
                          alt={it?.name || String(opt.id)}
                          className="w-9 h-9"
                          rounded="rounded-md border border-obsidian-500"
                          title={`${it?.name || opt.id} • ${opt.winRate.toFixed(1)}% WR (${it?.goldTotal || 0}g)`}
                        />
                        <span className="text-[9px] text-emerald-300 mt-0.5 tabular-nums">
                          {opt.winRate.toFixed(0)}%
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          {/* Skill Order with Live Level & Unspent Point Highlight */}
          {(() => {
            const isMatchingLive =
              Boolean(liveGold?.isActive) &&
              liveGold!.activePlayerChampionId === build.championId &&
              liveGold!.activePlayerLevel > 0;
            const spent = isMatchingLive ? liveGold!.activePlayerSpentSkillPoints : 0;
            const level = isMatchingLive ? liveGold!.activePlayerLevel : 0;
            const hasUnspent = isMatchingLive && level > spent && spent < 18;
            const targetSlotIdx = isMatchingLive
              ? Math.min(17, hasUnspent ? spent : Math.max(0, level))
              : -1;
            const nextSkill = targetSlotIdx >= 0 ? build.skillOrder[targetSlotIdx] : '';

            return (
              <div className="lf-card rounded-xl p-4">
                <div className="flex items-center justify-between flex-wrap gap-2 mb-2.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      {t.build.skillOrderHeader}
                    </h3>
                    {isMatchingLive && nextSkill && (
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold border flex items-center gap-1 ${
                          hasUnspent
                            ? 'bg-hextech-cyan/20 border-hextech-cyan text-hextech-cyan shadow-cyan animate-pulse'
                            : 'bg-obsidian-800 border-obsidian-500 text-slate-200'
                        }`}
                      >
                        <span>
                          {hasUnspent
                            ? t.build.levelUpNow(spent + 1)
                            : t.build.nextSkill(level, Math.min(18, level + 1))}
                        </span>
                        <span className={`px-1 rounded border ${SKILL_COLORS[nextSkill] || ''}`}>
                          {nextSkill}
                        </span>
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1">
                    {build.skillMaxOrder.split('').map((k, idx) => (
                      <React.Fragment key={idx}>
                        <span className={`px-1.5 py-0.5 text-[10px] font-bold rounded border ${SKILL_COLORS[k] || ''}`}>
                          {k}
                        </span>
                        {idx < 2 && <span className="text-slate-500 text-[10px]">›</span>}
                      </React.Fragment>
                    ))}
                  </div>
                </div>
                <div className="grid grid-cols-18 gap-1 overflow-x-auto pb-1 pt-0.5" style={{ gridTemplateColumns: 'repeat(18, minmax(22px, 1fr))' }}>
                  {build.skillOrder.slice(0, 18).map((skill, idx) => {
                    const isDone = isMatchingLive && idx < spent;
                    const isNext = isMatchingLive && idx === targetSlotIdx;
                    return (
                      <div key={idx} className="flex flex-col items-center gap-0.5">
                        <span
                          className={`text-[9px] tabular-nums ${
                            isNext ? 'text-hextech-cyan font-black' : isDone ? 'text-slate-600' : 'text-slate-500'
                          }`}
                        >
                          {idx + 1}
                        </span>
                        <div
                          className={`w-full h-6 rounded flex items-center justify-center text-[10px] font-extrabold border transition relative ${
                            isNext
                              ? `${SKILL_COLORS[skill] || ''} ring-2 ring-hextech-cyan scale-110 shadow-cyan z-10`
                              : isDone
                              ? 'bg-obsidian-900/70 text-slate-600 border-obsidian-700/60 opacity-45'
                              : SKILL_COLORS[skill] || 'bg-obsidian-800 text-slate-300 border-obsidian-600'
                          }`}
                          title={isDone ? t.build.alreadyLeveled : isNext ? (hasUnspent ? t.build.levelUpNowTitle : t.build.nextLevelTitle) : undefined}
                        >
                          {skill}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* Counters (only when available) */}
          {!compact && build.counters.length > 0 && (
            <div className="lf-card rounded-xl p-3.5 flex items-center justify-between gap-3 flex-wrap">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-300">
                <Shield className="w-4 h-4 text-rose-400" />
                <span>{t.build.hardMatchups}</span>
              </div>
              <div className="flex items-center gap-3 flex-wrap">
                {build.counters.map((c) => {
                  const enemy = staticData.champions[c.championId];
                  return (
                    <div
                      key={c.championId}
                      className="flex items-center gap-1.5 bg-obsidian-900/70 px-2 py-1 rounded-lg border border-obsidian-600/60"
                    >
                      <IconImg src={enemy?.iconUrl} alt={enemy?.name || ''} className="w-6 h-6" rounded="rounded-full" />
                      <span className="text-[11px] font-medium text-slate-200">{enemy?.name || c.championId}</span>
                      <span className="text-[11px] font-bold text-rose-300 tabular-nums">
                        {c.winRate.toFixed(1)}%
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
