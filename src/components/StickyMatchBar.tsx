import React from 'react';
import { Check } from 'lucide-react';
import { AppSnapshot, ChampionBuild, RoleKey, StaticGameData } from '../shared/types';
import { getTranslations } from '../shared/i18n';
import { IconImg } from './IconImg';

interface StickyMatchBarProps {
  snapshot: AppSnapshot;
  staticData: StaticGameData | null;
  compact?: boolean;
  onOpenBuild?: (championId: number, role: RoleKey) => void;
}

const SKILL_COLORS: Record<string, string> = {
  Q: 'bg-sky-500/25 text-sky-200 border-sky-400/60',
  W: 'bg-emerald-500/25 text-emerald-200 border-emerald-400/60',
  E: 'bg-amber-500/25 text-amber-200 border-amber-400/60',
  R: 'bg-hextech-gold/30 text-hextech-goldLight border-hextech-gold/70',
};

const ROLE_SHORT: Record<RoleKey, string> = {
  top: 'TOP',
  jungle: 'JNG',
  mid: 'MID',
  adc: 'ADC',
  support: 'SUPP',
  aram: 'ARAM',
};

const TIER2_BOOT_IDS = new Set<number>([3006, 3008, 3009, 3010, 3020, 3047, 3111, 3117, 3158]);

const TIER3_BOOT_TO_BASE: Record<number, number> = {
  3170: 3009, // Swiftmarch -> Boots of Swiftness
  3171: 3158, // Crimson Lucidity -> Ionian Boots of Lucidity
  3172: 3006, // Gunmetal Greaves -> Berserker's Greaves
  3173: 3111, // Chainlaced Crushers -> Mercury's Treads
  3174: 3047, // Armored Advance -> Plated Steelcaps
  3175: 3020, // Spellslinger's Shoes -> Sorcerer's Shoes
  3176: 3010, // Forever Forward -> Symbiotic Soles
};

function computeFinalBuildItems(build: ChampionBuild): number[] {
  const targetCount = build.role === 'adc' ? 7 : 6;
  const result: number[] = [];
  const seen = new Set<number>();

  const pushUnique = (id: number | undefined) => {
    if (!id || id <= 0 || seen.has(id) || result.length >= targetCount) return;
    seen.add(id);
    result.push(id);
  };

  for (const id of build.coreItems) pushUnique(id);

  const buckets = [
    build.fourthItemOptions || [],
    build.fifthItemOptions || [],
    build.sixthItemOptions || [],
    ...(targetCount === 7 ? [build.seventhItemOptions || []] : []),
  ];

  // First take the #1 most popular unused item from each slot in exact order
  for (const opts of buckets) {
    const pick = opts.find((o) => o.id > 0 && !seen.has(o.id));
    if (pick) pushUnique(pick.id);
  }

  // If any slot overlapped and we're short of 6/7 items, fill from remaining options
  for (const opts of buckets) {
    for (const o of opts) {
      if (result.length >= targetCount) break;
      pushUnique(o.id);
    }
  }

  return result.slice(0, targetCount);
}

export const StickyMatchBar: React.FC<StickyMatchBarProps> = ({
  snapshot,
  staticData,
  compact = false,
  onOpenBuild,
}) => {
  const build = snapshot.myMatchBuild;
  const isInMatch = Boolean(
    snapshot.liveGold.isActive ||
      snapshot.lcu.phase === 'InProgress' ||
      snapshot.settings.demoMode
  );

  if (!build || !staticData || !isInMatch) return null;

  const t = getTranslations(snapshot.settings.language);
  const champ = staticData.champions[build.championId];
  const champName = champ?.name || `#${build.championId}`;
  const finalItems = computeFinalBuildItems(build);
  const maxLetters = (build.skillMaxOrder || 'QWE').slice(0, 3).split('');

  // Mark items the player already owns in their live inventory
  const ownedIds = new Set<number>();
  for (const lane of snapshot.liveGold.lanes) {
    const lp = lane.blue?.isLocalPlayer ? lane.blue : lane.red?.isLocalPlayer ? lane.red : null;
    if (lp) {
      for (const it of lp.items) {
        if (it.id > 0) {
          ownedIds.add(it.id);
          const baseBoot = TIER3_BOOT_TO_BASE[it.id];
          if (baseBoot) ownedIds.add(baseBoot);
        }
      }
    }
  }
  if (snapshot.liveGold.activePlayerHasHiddenQuestTier2Boots) {
    for (const itemId of finalItems) {
      if (TIER2_BOOT_IDS.has(itemId)) {
        ownedIds.add(itemId);
      }
    }
  }

  return (
    <div
      className={`shrink-0 flex items-center justify-between gap-3 flex-wrap border-b border-hextech-gold/35 bg-gradient-to-r from-obsidian-950/95 via-obsidian-850/95 to-obsidian-950/95 ${
        compact ? 'px-3 py-1.5' : 'px-5 py-2'
      }`}
    >
      {/* Left: Champion icon + name + role */}
      <button
        type="button"
        onClick={() => onOpenBuild?.(build.championId, build.role)}
        title={t.stickyBar.openBuildTooltip(champName)}
        className="flex items-center gap-2 shrink-0 hover:opacity-90 transition text-left"
      >
        <div className="relative">
          <IconImg
            src={champ?.iconUrl}
            alt={champName}
            className={compact ? 'w-8 h-8' : 'w-9 h-9'}
            rounded="rounded-lg border border-hextech-gold/75"
          />
          <span className="absolute -bottom-1 -right-1 px-1 rounded bg-obsidian-950 border border-obsidian-500 text-[7px] font-black text-hextech-cyan leading-tight">
            {ROLE_SHORT[build.role]}
          </span>
        </div>
        <div className="hidden sm:block leading-tight">
          <div className="text-[11px] font-extrabold text-hextech-goldLight">{champName}</div>
          <div className="text-[9px] text-slate-400">
            {build.source === 'u.gg' ? `u.gg • ${build.patch}` : 'Fallback'}
          </div>
        </div>
      </button>

      {/* Center: Ordered Final Build (6 items, or 7 for ADC) */}
      <div className="flex items-center gap-1.5 flex-wrap justify-center">
        <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 mr-1">
          {t.stickyBar.build}
        </span>
        {finalItems.map((itemId, idx) => {
          const item = staticData.items[itemId];
          const owned = ownedIds.has(itemId);
          return (
            <React.Fragment key={`${itemId}-${idx}`}>
              <div className="relative">
                <IconImg
                  src={item?.iconUrl}
                  alt={item?.name || String(itemId)}
                  className={compact ? 'w-7 h-7' : 'w-8 h-8'}
                  rounded={`rounded-md border ${
                    owned ? 'border-emerald-400 ring-1 ring-emerald-400/60' : 'border-obsidian-500'
                  }`}
                  title={`${idx + 1}. ${item?.name || itemId} (${item?.goldTotal || 0}g)${
                    owned ? ` — ${t.stickyBar.inInventory}` : ''
                  }`}
                />
                {owned && (
                  <span className="absolute -top-1 -right-1 w-3.5 h-3.5 rounded-full bg-emerald-500 border border-obsidian-950 flex items-center justify-center">
                    <Check className="w-2.5 h-2.5 text-obsidian-950 stroke-[3]" />
                  </span>
                )}
              </div>
              {idx < finalItems.length - 1 && (
                <span className="text-slate-600 text-[10px] font-bold">›</span>
              )}
            </React.Fragment>
          );
        })}
      </div>

      {/* Right: Skill Max Order (Q › W › E only) */}
      <div className="flex items-center gap-1 shrink-0">
        <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 mr-1">
          {t.stickyBar.max}
        </span>
        {maxLetters.map((k, idx) => (
          <React.Fragment key={`${k}-${idx}`}>
            <span
              className={`w-6 h-6 rounded-md flex items-center justify-center text-[11px] font-black border ${
                SKILL_COLORS[k] || 'bg-obsidian-800 text-slate-200 border-obsidian-600'
              }`}
            >
              {k}
            </span>
            {idx < maxLetters.length - 1 && (
              <span className="text-slate-500 text-[10px] font-bold">›</span>
            )}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
};
