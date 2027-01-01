import fs from 'fs';
import path from 'path';
import {
  BuildCounter,
  BuildItemOption,
  ChampionBuild,
  DraftHelperData,
  DraftRecommendation,
  DraftRecommendationsRequest,
  MetaTierEntry,
  RoleKey,
  RuneTreeStatic,
} from '../../src/shared/types';
import { normalizePerkIdsForLcu } from './dataDragon';

export interface IMetaProvider {
  getBuild(
    championId: number,
    role: RoleKey,
    patchVersion: string,
    runeTrees: RuneTreeStatic[],
    forceRefresh?: boolean
  ): Promise<ChampionBuild>;
  getTierList(
    role: RoleKey,
    patchVersion: string,
    allChampionIds: number[],
    forceRefresh?: boolean
  ): Promise<MetaTierEntry[]>;
  clearCache(): void;
}

const ROLE_TO_UGG_ID: Record<RoleKey, string> = {
  jungle: '1',
  support: '2',
  adc: '3',
  top: '4',
  mid: '5',
  aram: '6',
};

const UGG_ID_TO_ROLE: Record<number, RoleKey> = {
  1: 'jungle',
  2: 'support',
  3: 'adc',
  4: 'top',
  5: 'mid',
  6: 'aram',
};

const CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

function tierFromPercentile(rank: number, total: number): 'S+' | 'S' | 'A' | 'B' | 'C' | 'D' {
  if (total <= 0 || rank <= 0) return 'B';
  const pct = rank / total;
  if (pct <= 0.1) return 'S+';
  if (pct <= 0.25) return 'S';
  if (pct <= 0.5) return 'A';
  if (pct <= 0.72) return 'B';
  if (pct <= 0.88) return 'C';
  return 'D';
}

function tierFromWinRate(winRate: number): 'S+' | 'S' | 'A' | 'B' | 'C' | 'D' {
  if (winRate >= 53.5) return 'S+';
  if (winRate >= 52.0) return 'S';
  if (winRate >= 50.5) return 'A';
  if (winRate >= 49.0) return 'B';
  if (winRate >= 47.5) return 'C';
  return 'D';
}

function toPatchSlug(version: string): string {
  const parts = version.split('.');
  return `${parts[0] || '16'}_${parts[1] || '24'}`;
}

function prevPatchSlug(slug: string): string {
  const [maj, min] = slug.split('_').map(Number);
  if (Number.isFinite(maj) && Number.isFinite(min) && min > 1) {
    return `${maj}_${min - 1}`;
  }
  return slug;
}

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 8000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { 'User-Agent': 'LeagueFriendly/1.0' },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

async function runWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let idx = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (idx < items.length) {
      const current = idx;
      idx += 1;
      results[current] = await worker(items[current]);
    }
  });
  await Promise.all(runners);
  return results;
}

function parseItemOptions(raw: any): BuildItemOption[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((entry) => Array.isArray(entry) && entry.length >= 3)
    .map((entry) => {
      const id = Number(entry[0]);
      const wins = Number(entry[1]);
      const matches = Number(entry[2]);
      return {
        id,
        winRate: matches > 0 ? (wins / matches) * 100 : 0,
        matches,
      };
    })
    .filter((opt) => opt.id > 0 && opt.matches > 0)
    .sort((a, b) => b.matches - a.matches)
    .slice(0, 5);
}

interface MetaCacheFile {
  builds: Record<string, ChampionBuild>;
  tierLists: Record<string, { updatedAt: number; entries: MetaTierEntry[] }>;
}

export class FallbackMetaProvider {
  buildFallback(championId: number, role: RoleKey, patch: string, runeTrees: RuneTreeStatic[]): ChampionBuild {
    const presets: Record<RoleKey, { primary: number; sub: number; perks: number[]; shards: number[]; spells: number[]; start: number[]; core: number[]; fourth: number[]; skills: string }> = {
      top: {
        primary: 8000,
        sub: 8400,
        perks: [8010, 9111, 9104, 8299, 8473, 8451],
        shards: [5005, 5008, 5001],
        spells: [4, 12],
        start: [1054, 2003],
        core: [3078, 3047, 3053],
        fourth: [6333, 3065, 3026],
        skills: 'QWE',
      },
      jungle: {
        primary: 8000,
        sub: 8300,
        perks: [8010, 9111, 9104, 8014, 8304, 8347],
        shards: [5005, 5008, 5001],
        spells: [4, 11],
        start: [1102, 2003],
        core: [6610, 3111, 3071],
        fourth: [6333, 3053, 3026],
        skills: 'QWE',
      },
      mid: {
        primary: 8100,
        sub: 8200,
        perks: [8112, 8139, 8140, 8106, 8226, 8237],
        shards: [5005, 5008, 5011],
        spells: [4, 14],
        start: [1056, 2003, 2003],
        core: [3118, 3020, 4645],
        fourth: [3089, 3157, 3135],
        skills: 'QWE',
      },
      adc: {
        primary: 8000,
        sub: 8300,
        perks: [8008, 9111, 9103, 8014, 8304, 8347],
        shards: [5005, 5008, 5001],
        spells: [4, 21],
        start: [1055, 2003],
        core: [3032, 3006, 3031],
        fourth: [3036, 3094, 3072],
        skills: 'QWE',
      },
      support: {
        primary: 8200,
        sub: 8300,
        perks: [8214, 8226, 8210, 8237, 8345, 8347],
        shards: [5007, 5008, 5011],
        spells: [4, 14],
        start: [3865, 2003, 2003],
        core: [3870, 3158, 3107],
        fourth: [3504, 3190, 3222],
        skills: 'EQW',
      },
      aram: {
        primary: 8100,
        sub: 8200,
        perks: [8112, 8139, 8140, 8106, 8226, 8210],
        shards: [5005, 5008, 5001],
        spells: [4, 32],
        start: [3802, 2031],
        core: [6655, 3020, 4645],
        fourth: [3089, 3157, 3135],
        skills: 'QWE',
      },
    };

    const p = presets[role];
    const { selectedPerkIds, statShardIds } = normalizePerkIdsForLcu(
      runeTrees,
      p.primary,
      p.sub,
      p.perks,
      p.shards
    );

    const skillOrder =
      p.skills === 'EQW'
        ? ['E', 'Q', 'W', 'E', 'E', 'R', 'E', 'Q', 'E', 'Q', 'R', 'Q', 'Q', 'W', 'W', 'R', 'W', 'W']
        : ['Q', 'W', 'E', 'Q', 'Q', 'R', 'Q', 'W', 'Q', 'W', 'R', 'W', 'W', 'E', 'E', 'R', 'E', 'E'];

    return {
      championId,
      role,
      patch,
      source: 'fallback',
      tier: 'A',
      winRate: 50.2,
      pickRate: 4.5,
      banRate: 2.1,
      matches: 0,
      primaryStyleId: p.primary,
      subStyleId: p.sub,
      selectedPerkIds,
      statShardIds,
      spells: p.spells,
      startingItems: p.start,
      coreItems: p.core,
      fourthItemOptions: p.fourth.map((id) => ({ id, winRate: 52.0, matches: 0 })),
      fifthItemOptions: p.fourth.map((id) => ({ id, winRate: 53.0, matches: 0 })),
      sixthItemOptions: p.fourth.map((id) => ({ id, winRate: 54.0, matches: 0 })),
      seventhItemOptions:
        role === 'adc'
          ? [3072, 3139, 3026].map((id) => ({ id, winRate: 55.0, matches: 0 }))
          : [],
      skillOrder,
      skillMaxOrder: p.skills,
      counters: [],
      updatedAt: Date.now(),
    };
  }
}

export class UGGMetaProvider implements IMetaProvider {
  private cachePath: string;
  private cache: MetaCacheFile = { builds: {}, tierLists: {} };
  private fallback = new FallbackMetaProvider();
  private primaryRolesCache: { patch: string; updatedAt: number; data: Record<string, number[]> } | null = null;
  private countersCache = new Map<string, { updatedAt: number; entries: DraftRecommendation[] }>();
  private duosCache = new Map<
    string,
    {
      updatedAt: number;
      entries: Array<{ partnerId: number; partnerRole: RoleKey; winRate: number; matches: number }>;
    }
  >();

  constructor(userDataDir?: string) {
    this.cachePath = userDataDir ? path.join(userDataDir, 'meta-cache.json') : '';
    if (this.cachePath && fs.existsSync(this.cachePath)) {
      try {
        const raw = JSON.parse(fs.readFileSync(this.cachePath, 'utf-8')) as MetaCacheFile;
        if (raw?.builds && raw?.tierLists) {
          this.cache = raw;
        }
      } catch {
        // Ignore corrupt cache
      }
    }
  }

  private saveCache(): void {
    if (!this.cachePath) return;
    try {
      fs.mkdirSync(path.dirname(this.cachePath), { recursive: true });
      fs.writeFileSync(this.cachePath, JSON.stringify(this.cache), 'utf-8');
    } catch {
      // Non-fatal
    }
  }

  clearCache(): void {
    this.cache = { builds: {}, tierLists: {} };
    this.primaryRolesCache = null;
    this.countersCache.clear();
    this.duosCache.clear();
    this.saveCache();
  }

  private async fetchWithPatchFallback<T>(
    urlBuilder: (patchSlug: string) => string,
    patchVersion: string
  ): Promise<{ data: T; patchSlug: string }> {
    const primary = toPatchSlug(patchVersion);
    try {
      const data = await fetchJsonWithTimeout<T>(urlBuilder(primary));
      return { data, patchSlug: primary };
    } catch {
      const fallbackPatch = prevPatchSlug(primary);
      if (fallbackPatch !== primary) {
        const data = await fetchJsonWithTimeout<T>(urlBuilder(fallbackPatch));
        return { data, patchSlug: fallbackPatch };
      }
      throw new Error(`Failed fetching u.gg data for ${primary}`);
    }
  }

  private pickBestTierBucket(regionObj: any, preferredKeys: string[]): any {
    if (!regionObj || typeof regionObj !== 'object') return null;
    for (const k of preferredKeys) {
      if (regionObj[k]) return regionObj[k];
    }
    const keys = Object.keys(regionObj);
    return keys.length > 0 ? regionObj[keys[0]] : null;
  }

  async getBuild(
    championId: number,
    role: RoleKey,
    patchVersion: string,
    runeTrees: RuneTreeStatic[],
    forceRefresh = false
  ): Promise<ChampionBuild> {
    const cacheKey = `${championId}:${role}`;
    const existing = this.cache.builds[cacheKey];
    if (!forceRefresh && existing && existing.source === 'u.gg' && Date.now() - existing.updatedAt < CACHE_TTL_MS) {
      return existing;
    }

    const queue = role === 'aram' ? 'normal_aram' : 'ranked_solo_5x5';
    const roleId = ROLE_TO_UGG_ID[role];

    try {
      const { data: overview, patchSlug } = await this.fetchWithPatchFallback<any>(
        (slug) => `https://stats2.u.gg/lol/1.5/overview/${slug}/${queue}/${championId}/1.5.0.json`,
        patchVersion
      );

      const regionObj = overview?.['12'] || this.pickBestTierBucket(overview, ['12']);
      const tierObj = this.pickBestTierBucket(
        regionObj,
        role === 'aram' ? ['8', '10', '1'] : ['10', '8', '1']
      );
      const roleEntry = tierObj?.[roleId] || this.pickBestTierBucket(tierObj, [roleId]);
      const dataArr = roleEntry?.[0];

      if (!Array.isArray(dataArr) || dataArr.length < 7) {
        throw new Error('Unexpected u.gg overview payload shape');
      }

      const runesBlock = dataArr[0];
      const spellsBlock = dataArr[1];
      const startBlock = dataArr[2];
      const coreBlock = dataArr[3];
      const skillsBlock = dataArr[4];
      const lateItemsBlock = dataArr[5];
      const recordBlock = dataArr[6];
      const shardsBlock = dataArr[8];

      const primaryStyleId = Number(runesBlock?.[2] ?? 8100);
      const subStyleId = Number(runesBlock?.[3] ?? 8200);
      const rawPerks = Array.isArray(runesBlock?.[4]) ? runesBlock[4].map(Number) : [];
      const rawShards = Array.isArray(shardsBlock?.[2]) ? shardsBlock[2] : [5005, 5008, 5001];

      const { selectedPerkIds, statShardIds } = normalizePerkIdsForLcu(
        runeTrees,
        primaryStyleId,
        subStyleId,
        rawPerks,
        rawShards
      );

      const spells = Array.isArray(spellsBlock?.[2]) ? spellsBlock[2].map(Number).filter((n: number) => n > 0) : [4, 14];
      const startingItems = Array.isArray(startBlock?.[2]) ? startBlock[2].map(Number).filter((n: number) => n > 0) : [];
      const coreItems = Array.isArray(coreBlock?.[2]) ? coreBlock[2].map(Number).filter((n: number) => n > 0) : [];
      const skillOrder = Array.isArray(skillsBlock?.[2]) ? skillsBlock[2].map(String) : [];
      const skillMaxOrder = String(skillsBlock?.[3] || 'QWE');

      const fourthItemOptions = parseItemOptions(lateItemsBlock?.[0]);
      const fifthItemOptions = parseItemOptions(lateItemsBlock?.[1]);
      const sixthItemOptions = parseItemOptions(lateItemsBlock?.[2]);
      const seventhItemOptions = role === 'adc' ? parseItemOptions(lateItemsBlock?.[6]) : [];

      const wins = Number(recordBlock?.[0] ?? 0);
      const matches = Number(recordBlock?.[1] ?? 0);
      let winRate = matches > 0 ? (wins / matches) * 100 : 50;
      let pickRate = 0;
      let banRate = 0;
      let tier: ChampionBuild['tier'] = tierFromWinRate(winRate);
      let counters: BuildCounter[] = [];

      // Enrich with rankings data (pick rate, ban rate, tier, counters) for Summoner's Rift roles
      if (role !== 'aram') {
        try {
          const rankings = await fetchJsonWithTimeout<any>(
            `https://stats2.u.gg/lol/1.5/rankings/${patchSlug}/ranked_solo_5x5/${championId}/1.5.0.json`,
            6000
          );
          const rRow = rankings?.['12']?.['10']?.[roleId];
          if (Array.isArray(rRow) && rRow.length >= 14) {
            const rWins = Number(rRow[0] ?? wins);
            const rMatches = Number(rRow[1] ?? matches);
            const rank = Number(rRow[2] ?? 0);
            const totalChamps = Number(rRow[3] ?? 0);
            const bans = Number(rRow[10] ?? 0);
            const totalRoleMatches = Number(rRow[13] ?? 0);

            if (rMatches > 0) {
              winRate = (rWins / rMatches) * 100;
            }
            if (totalRoleMatches > 0) {
              pickRate = (rMatches / totalRoleMatches) * 100;
              banRate = (bans / totalRoleMatches) * 100;
            }
            tier = tierFromPercentile(rank, totalChamps);

            const rawCounters = Array.isArray(rRow[12]) ? rRow[12] : [];
            counters = rawCounters
              .filter((c: any) => Array.isArray(c) && c.length >= 3 && Number(c[2]) >= 100)
              .map((c: any) => ({
                championId: Number(c[0]),
                winRate: (Number(c[1]) / Number(c[2])) * 100,
                matches: Number(c[2]),
              }))
              .sort((a: BuildCounter, b: BuildCounter) => a.winRate - b.winRate)
              .slice(0, 5);
          }
        } catch {
          // Overview still succeeded, proceed without counters/banRate
        }
      }

      const build: ChampionBuild = {
        championId,
        role,
        patch: patchSlug.replace('_', '.'),
        source: 'u.gg',
        tier,
        winRate: Number(winRate.toFixed(2)),
        pickRate: Number(pickRate.toFixed(2)),
        banRate: Number(banRate.toFixed(2)),
        matches,
        primaryStyleId,
        subStyleId,
        selectedPerkIds,
        statShardIds,
        spells: spells.length >= 2 ? spells.slice(0, 2) : [4, 14],
        startingItems,
        coreItems,
        fourthItemOptions,
        fifthItemOptions,
        sixthItemOptions,
        seventhItemOptions,
        skillOrder,
        skillMaxOrder,
        counters,
        updatedAt: Date.now(),
      };

      this.cache.builds[cacheKey] = build;
      this.saveCache();
      return build;
    } catch {
      return this.fallback.buildFallback(championId, role, patchVersion, runeTrees);
    }
  }

  private async getPrimaryRoles(patchVersion: string): Promise<{ data: Record<string, number[]>; patchSlug: string }> {
    const slug = toPatchSlug(patchVersion);
    if (
      this.primaryRolesCache &&
      this.primaryRolesCache.patch === slug &&
      Date.now() - this.primaryRolesCache.updatedAt < CACHE_TTL_MS
    ) {
      return { data: this.primaryRolesCache.data, patchSlug: slug };
    }
    const { data, patchSlug } = await this.fetchWithPatchFallback<Record<string, number[]>>(
      (p) => `https://stats2.u.gg/lol/1.5/primary_roles/${p}/1.5.0.json`,
      patchVersion
    );
    this.primaryRolesCache = { patch: patchSlug, updatedAt: Date.now(), data };
    return { data, patchSlug };
  }

  async getTierList(
    role: RoleKey,
    patchVersion: string,
    allChampionIds: number[],
    forceRefresh = false
  ): Promise<MetaTierEntry[]> {
    const cached = this.cache.tierLists[role];
    if (!forceRefresh && cached && cached.entries.length > 0 && Date.now() - cached.updatedAt < CACHE_TTL_MS) {
      return cached.entries;
    }

    try {
      if (role === 'aram') {
        const subset = allChampionIds.slice(0, 48);
        const { patchSlug } = await this.fetchWithPatchFallback<any>(
          (slug) => `https://stats2.u.gg/lol/1.5/overview/${slug}/normal_aram/103/1.5.0.json`,
          patchVersion
        );
        const entries = await runWithConcurrency(subset, 12, async (champId): Promise<MetaTierEntry | null> => {
          try {
            const ov = await fetchJsonWithTimeout<any>(
              `https://stats2.u.gg/lol/1.5/overview/${patchSlug}/normal_aram/${champId}/1.5.0.json`,
              5000
            );
            const row = ov?.['12']?.['8']?.['6']?.[0];
            const wins = Number(row?.[6]?.[0] ?? 0);
            const matches = Number(row?.[6]?.[1] ?? 0);
            if (matches < 200) return null;
            const winRate = (wins / matches) * 100;
            return {
              championId: champId,
              role: 'aram',
              tier: tierFromWinRate(winRate),
              rank: 0,
              winRate: Number(winRate.toFixed(2)),
              pickRate: 0,
              banRate: 0,
              matches,
              source: 'u.gg',
            };
          } catch {
            return null;
          }
        });
        const valid = entries
          .filter((e): e is MetaTierEntry => e !== null)
          .sort((a, b) => b.winRate - a.winRate)
          .map((e, i) => ({ ...e, rank: i + 1 }));

        if (valid.length > 0) {
          this.cache.tierLists[role] = { updatedAt: Date.now(), entries: valid };
          this.saveCache();
          return valid;
        }
      } else {
        const roleIdNum = Number(ROLE_TO_UGG_ID[role]);
        const roleIdStr = ROLE_TO_UGG_ID[role];
        const { data: primaryRoles, patchSlug } = await this.getPrimaryRoles(patchVersion);

        const targetChampIds = Object.entries(primaryRoles)
          .filter(([, roles]) => Array.isArray(roles) && roles.slice(0, 2).includes(roleIdNum))
          .map(([idStr]) => Number(idStr))
          .filter((id) => allChampionIds.includes(id));

        const entries = await runWithConcurrency(targetChampIds, 12, async (champId): Promise<MetaTierEntry | null> => {
          try {
            const rankings = await fetchJsonWithTimeout<any>(
              `https://stats2.u.gg/lol/1.5/rankings/${patchSlug}/ranked_solo_5x5/${champId}/1.5.0.json`,
              5000
            );
            const rRow = rankings?.['12']?.['10']?.[roleIdStr];
            if (!Array.isArray(rRow) || rRow.length < 14) return null;
            const wins = Number(rRow[0] ?? 0);
            const matches = Number(rRow[1] ?? 0);
            const rank = Number(rRow[2] ?? 0);
            const totalChamps = Number(rRow[3] ?? 0);
            const bans = Number(rRow[10] ?? 0);
            const totalRoleMatches = Number(rRow[13] ?? 0);
            if (matches < 500) return null;
            const winRate = (wins / matches) * 100;
            const pickRate = totalRoleMatches > 0 ? (matches / totalRoleMatches) * 100 : 0;
            const banRate = totalRoleMatches > 0 ? (bans / totalRoleMatches) * 100 : 0;
            return {
              championId: champId,
              role,
              tier: tierFromPercentile(rank, totalChamps),
              rank: rank || 999,
              winRate: Number(winRate.toFixed(2)),
              pickRate: Number(pickRate.toFixed(2)),
              banRate: Number(banRate.toFixed(2)),
              matches,
              source: 'u.gg',
            };
          } catch {
            return null;
          }
        });

        const valid = entries
          .filter((e): e is MetaTierEntry => e !== null)
          .sort((a, b) => a.rank - b.rank || b.winRate - a.winRate)
          .map((e, idx) => ({ ...e, rank: idx + 1 }));

        if (valid.length > 0) {
          this.cache.tierLists[role] = { updatedAt: Date.now(), entries: valid };
          this.saveCache();
          return valid;
        }
      }
    } catch {
      // Fall through to fallback list
    }

    const fallbackChamps = allChampionIds.slice(0, 12);
    return fallbackChamps.map((champId, idx) => ({
      championId: champId,
      role,
      tier: idx < 2 ? 'S+' : idx < 5 ? 'S' : idx < 9 ? 'A' : 'B',
      rank: idx + 1,
      winRate: Number((53.5 - idx * 0.4).toFixed(2)),
      pickRate: Number((8.5 - idx * 0.35).toFixed(2)),
      banRate: Number((6.2 - idx * 0.3).toFixed(2)),
      matches: 0,
      source: 'fallback',
    }));
  }

  private async fetchDuosRaw(
    champId: number,
    role: RoleKey,
    patchSlug: string
  ): Promise<Array<{ partnerId: number; partnerRole: RoleKey; winRate: number; matches: number }>> {
    const key = `${patchSlug}:${champId}:${role}`;
    const cached = this.duosCache.get(key);
    if (cached && Date.now() - cached.updatedAt < CACHE_TTL_MS) {
      return cached.entries;
    }

    try {
      const data = await fetchJsonWithTimeout<any>(
        `https://stats2.u.gg/lol/1.5/champion_duos/${patchSlug}/ranked_solo_5x5/${champId}/1.5.0.json`,
        8000
      );
      const roleIdStr = ROLE_TO_UGG_ID[role];
      const regionObj = data?.['12'] || this.pickBestTierBucket(data, ['12']);
      const tierObj = this.pickBestTierBucket(regionObj, ['10', '8', '1']);
      const rawList: any[] = Array.isArray(tierObj?.[roleIdStr]?.[0]) ? tierObj[roleIdStr][0] : [];

      const entries = rawList
        .filter((row) => Array.isArray(row) && row.length >= 4 && Number(row[2]) >= 30)
        .map((row) => {
          const partnerId = Number(row[0]);
          const wins = Number(row[1]);
          const matches = Number(row[2]);
          const partnerRoleNum = Number(row[row.length - 1]);
          return {
            partnerId,
            partnerRole: UGG_ID_TO_ROLE[partnerRoleNum] || 'mid',
            winRate: (wins / matches) * 100,
            matches,
          };
        })
        .filter((e) => e.partnerId > 0 && e.matches >= 30);

      this.duosCache.set(key, { updatedAt: Date.now(), entries });
      return entries;
    } catch {
      return [];
    }
  }

  private async fetchCountersForEnemy(
    enemyChampId: number,
    enemyRole: RoleKey,
    patchSlug: string,
    excludedSet: Set<number>
  ): Promise<DraftRecommendation[]> {
    const key = `${patchSlug}:${enemyChampId}:${enemyRole}`;
    const cached = this.countersCache.get(key);
    let fullList: DraftRecommendation[] = [];

    if (cached && Date.now() - cached.updatedAt < CACHE_TTL_MS) {
      fullList = cached.entries;
    } else {
      try {
        const rankings = await fetchJsonWithTimeout<any>(
          `https://stats2.u.gg/lol/1.5/rankings/${patchSlug}/ranked_solo_5x5/${enemyChampId}/1.5.0.json`,
          6000
        );
        const roleIdStr = ROLE_TO_UGG_ID[enemyRole];
        const regionObj = rankings?.['12'] || this.pickBestTierBucket(rankings, ['12']);
        const tierObj = this.pickBestTierBucket(regionObj, ['10', '8', '1']);
        let rRow = tierObj?.[roleIdStr];
        if (!Array.isArray(rRow) || !Array.isArray(rRow[12]) || rRow[12].length === 0) {
          rRow = this.pickBestTierBucket(tierObj, [roleIdStr]);
        }
        const rawCounters: any[] = Array.isArray(rRow?.[12]) ? rRow[12] : [];

        const parseWithMin = (minMatches: number): DraftRecommendation[] =>
          rawCounters
            .filter((c) => Array.isArray(c) && c.length >= 3 && Number(c[2]) >= minMatches)
            .map((c) => ({
              championId: Number(c[0]),
              role: enemyRole,
              winRate: Number(((Number(c[1]) / Number(c[2])) * 100).toFixed(1)),
              matches: Number(c[2]),
            }))
            .filter((c) => c.championId > 0)
            .sort((a, b) => b.winRate - a.winRate);

        fullList = parseWithMin(150);
        if (fullList.length < 5) {
          fullList = parseWithMin(50);
        }
        this.countersCache.set(key, { updatedAt: Date.now(), entries: fullList });
      } catch {
        return [];
      }
    }

    return fullList.filter((c) => !excludedSet.has(c.championId)).slice(0, 5);
  }

  async getDraftRecommendations(
    req: DraftRecommendationsRequest,
    patchVersion: string
  ): Promise<DraftHelperData> {
    const empty: DraftHelperData = {
      myRole: req.myRole,
      counterTargetChampId: 0,
      counterTargetRole: req.myRole,
      counters: [],
      synergyAllyChampId: 0,
      synergyAllyRole: req.myRole === 'adc' ? 'support' : 'jungle',
      synergies: [],
    };
    if (req.myRole === 'aram') {
      return empty;
    }

    let primaryRoles: Record<string, number[]> = {};
    let patchSlug = toPatchSlug(patchVersion);
    try {
      const pr = await this.getPrimaryRoles(patchVersion);
      primaryRoles = pr.data;
      patchSlug = pr.patchSlug;
    } catch {
      // Proceed with fallback role inference
    }

    const myRoleNum = Number(ROLE_TO_UGG_ID[req.myRole]);
    const excludedSet = new Set(req.excludedChampIds.filter((n) => n > 0));

    const inferPrimaryRole = (champId: number): RoleKey => {
      const rNum = primaryRoles[String(champId)]?.[0];
      return (rNum && UGG_ID_TO_ROLE[rNum]) || 'mid';
    };

    const playsRole = (champId: number, role: RoleKey, strictPrimary: boolean): boolean => {
      const list = primaryRoles[String(champId)];
      if (!Array.isArray(list) || list.length === 0) return false;
      const rNum = Number(ROLE_TO_UGG_ID[role]);
      return strictPrimary ? list[0] === rNum : list.slice(0, 2).includes(rNum);
    };

    // --- Select counter target enemy ---
    const enemies = req.enemyChampIds.filter((id) => id > 0);
    let counterTargetChampId = 0;
    if (req.preferredEnemyId && enemies.includes(req.preferredEnemyId)) {
      counterTargetChampId = req.preferredEnemyId;
    } else {
      counterTargetChampId =
        enemies.find((id) => primaryRoles[String(id)]?.[0] === myRoleNum) ||
        enemies.find((id) => primaryRoles[String(id)]?.slice(0, 2).includes(myRoleNum)) ||
        enemies[0] ||
        0;
    }

    const counterTargetRole: RoleKey = counterTargetChampId
      ? playsRole(counterTargetChampId, req.myRole, false)
        ? req.myRole
        : inferPrimaryRole(counterTargetChampId)
      : req.myRole;

    // --- Select synergy target ally ---
    const allies = req.allyChampIds.filter((id) => id > 0);
    const preferredAllyRolesByMyRole: Record<RoleKey, RoleKey[]> = {
      adc: ['support'],
      support: ['adc', 'jungle'],
      jungle: ['mid', 'top'],
      mid: ['jungle'],
      top: ['jungle'],
      aram: [],
    };
    const prefAllyRoles = preferredAllyRolesByMyRole[req.myRole] || ['jungle'];

    let synergyAllyChampId = 0;
    if (req.preferredAllyId && allies.includes(req.preferredAllyId)) {
      synergyAllyChampId = req.preferredAllyId;
    } else {
      for (const targetRole of prefAllyRoles) {
        const hit = allies.find((id) => inferPrimaryRole(id) === targetRole);
        if (hit) {
          synergyAllyChampId = hit;
          break;
        }
      }
      if (!synergyAllyChampId && allies.length > 0) {
        synergyAllyChampId = allies[0];
      }
    }

    const synergyAllyRole: RoleKey = synergyAllyChampId
      ? inferPrimaryRole(synergyAllyChampId)
      : prefAllyRoles[0] || 'jungle';

    const countersPromise =
      counterTargetChampId > 0
        ? this.fetchCountersForEnemy(counterTargetChampId, counterTargetRole, patchSlug, excludedSet)
        : Promise.resolve([]);

    const synergiesPromise = (async (): Promise<DraftRecommendation[]> => {
      if (!synergyAllyChampId) return [];

      const isDirectPair =
        (synergyAllyRole === 'support' && req.myRole === 'adc') ||
        ((synergyAllyRole === 'adc' || synergyAllyRole === 'jungle') && req.myRole === 'support') ||
        ((synergyAllyRole === 'mid' || synergyAllyRole === 'top') && req.myRole === 'jungle');

      if (isDirectPair) {
        const raw = await this.fetchDuosRaw(synergyAllyChampId, synergyAllyRole, patchSlug);
        const matchingRole = raw.filter(
          (e) => e.partnerRole === req.myRole && !excludedSet.has(e.partnerId)
        );
        const strict = matchingRole.filter((e) => playsRole(e.partnerId, req.myRole, true) && e.matches >= 500);
        const pool =
          strict.length >= 5
            ? strict
            : matchingRole.filter((e) => playsRole(e.partnerId, req.myRole, false) && e.matches >= 150).length >= 5
            ? matchingRole.filter((e) => playsRole(e.partnerId, req.myRole, false) && e.matches >= 150)
            : matchingRole.filter((e) => e.matches >= 100);

        return [...pool]
          .sort((a, b) => b.winRate - a.winRate)
          .slice(0, 5)
          .map((e) => ({
            championId: e.partnerId,
            role: req.myRole,
            winRate: Number(e.winRate.toFixed(1)),
            matches: e.matches,
          }));
      }

      // Reverse fast path (e.g. myRole === 'mid' | 'top' paired with ally jungle)
      if ((req.myRole === 'mid' || req.myRole === 'top') && synergyAllyRole === 'jungle') {
        const cachedTier = this.cache.tierLists[req.myRole]?.entries || [];
        const tierIds = cachedTier.map((e) => e.championId).filter((id) => !excludedSet.has(id));
        const fallbackIds = Object.entries(primaryRoles)
          .filter(([, roles]) => Array.isArray(roles) && roles[0] === myRoleNum)
          .map(([idStr]) => Number(idStr))
          .filter((id) => id > 0 && !excludedSet.has(id));
        const candidates = (tierIds.length >= 12 ? tierIds : fallbackIds).slice(0, 12);

        const found = await runWithConcurrency(
          candidates,
          6,
          async (candId): Promise<DraftRecommendation | null> => {
            const duos = await this.fetchDuosRaw(candId, req.myRole, patchSlug);
            const hit = duos.find((d) => d.partnerId === synergyAllyChampId && d.matches >= 80);
            if (!hit) return null;
            return {
              championId: candId,
              role: req.myRole,
              winRate: Number(hit.winRate.toFixed(1)),
              matches: hit.matches,
            };
          }
        );

        return found
          .filter((x): x is DraftRecommendation => x !== null)
          .sort((a, b) => b.winRate - a.winRate)
          .slice(0, 5);
      }

      return [];
    })();

    const [counters, synergies] = await Promise.all([countersPromise, synergiesPromise]);

    return {
      myRole: req.myRole,
      counterTargetChampId,
      counterTargetRole,
      counters,
      synergyAllyChampId,
      synergyAllyRole,
      synergies,
    };
  }
}
