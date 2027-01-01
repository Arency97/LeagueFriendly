import fs from 'fs';
import path from 'path';
import {
  ChampionStatic,
  ItemStatic,
  RuneTreeStatic,
  SpellStatic,
  StaticGameData,
  StatShardStatic,
} from '../../src/shared/types';

const CDRAGON_BASE =
  'https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default/v1/perk-images/statmods';

export const STAT_SHARDS_PL: Record<number, StatShardStatic> = {
  5008: { id: 5008, name: 'Siła adaptacyjna', iconUrl: `${CDRAGON_BASE}/statmodsadaptiveforceicon.png`, row: 0 },
  5005: { id: 5005, name: 'Prędkość ataku', iconUrl: `${CDRAGON_BASE}/statmodsattackspeedicon.png`, row: 0 },
  5007: { id: 5007, name: 'Przyspieszenie umiejętności', iconUrl: `${CDRAGON_BASE}/statmodscdrscalingicon.png`, row: 0 },
  5010: { id: 5010, name: 'Prędkość ruchu', iconUrl: `${CDRAGON_BASE}/statmodsmovementspeedicon.png`, row: 1 },
  5001: { id: 5001, name: 'Zdrowie (skalowanie)', iconUrl: `${CDRAGON_BASE}/statmodshealthscalingicon.png`, row: 2 },
  5011: { id: 5011, name: 'Stałe zdrowie', iconUrl: `${CDRAGON_BASE}/statmodshealthplusicon.png`, row: 1 },
  5013: { id: 5013, name: 'Wytrzymałość i odporność na spowol.', iconUrl: `${CDRAGON_BASE}/statmodstenacityicon.png`, row: 2 },
  5002: { id: 5002, name: 'Pancerz', iconUrl: `${CDRAGON_BASE}/statmodsarmoricon.png`, row: 2 },
  5003: { id: 5003, name: 'Odporność na magię', iconUrl: `${CDRAGON_BASE}/statmodsmagicresicon.png`, row: 2 },
};

export const STAT_SHARDS_EN: Record<number, StatShardStatic> = {
  5008: { id: 5008, name: 'Adaptive Force', iconUrl: `${CDRAGON_BASE}/statmodsadaptiveforceicon.png`, row: 0 },
  5005: { id: 5005, name: 'Attack Speed', iconUrl: `${CDRAGON_BASE}/statmodsattackspeedicon.png`, row: 0 },
  5007: { id: 5007, name: 'Ability Haste', iconUrl: `${CDRAGON_BASE}/statmodscdrscalingicon.png`, row: 0 },
  5010: { id: 5010, name: 'Move Speed', iconUrl: `${CDRAGON_BASE}/statmodsmovementspeedicon.png`, row: 1 },
  5001: { id: 5001, name: 'Health Scaling', iconUrl: `${CDRAGON_BASE}/statmodshealthscalingicon.png`, row: 2 },
  5011: { id: 5011, name: 'Flat Health', iconUrl: `${CDRAGON_BASE}/statmodshealthplusicon.png`, row: 1 },
  5013: { id: 5013, name: 'Tenacity & Slow Resist', iconUrl: `${CDRAGON_BASE}/statmodstenacityicon.png`, row: 2 },
  5002: { id: 5002, name: 'Armor', iconUrl: `${CDRAGON_BASE}/statmodsarmoricon.png`, row: 2 },
  5003: { id: 5003, name: 'Magic Resist', iconUrl: `${CDRAGON_BASE}/statmodsmagicresicon.png`, row: 2 },
};

export const DEFAULT_STAT_SHARDS = STAT_SHARDS_PL;

async function fetchJson<T>(url: string, timeoutMs = 12000): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} for ${url}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export class DataDragonService {
  private cachePath: string;
  private cached: StaticGameData | null = null;
  private championKeyToId: Map<string, number> = new Map();
  private championNameToId: Map<string, number> = new Map();

  constructor(userDataDir?: string) {
    this.cachePath = userDataDir ? path.join(userDataDir, 'ddragon-cache.json') : '';
    if (this.cachePath && fs.existsSync(this.cachePath)) {
      try {
        const parsed = JSON.parse(fs.readFileSync(this.cachePath, 'utf-8')) as StaticGameData;
        if (parsed?.version && parsed?.champions && parsed?.items) {
          this.cached = parsed;
          this.rebuildIndexes(parsed);
        }
      } catch {
        // Ignore corrupt cache
      }
    }
  }

  private rebuildIndexes(data: StaticGameData): void {
    this.championKeyToId.clear();
    this.championNameToId.clear();
    for (const champ of Object.values(data.champions)) {
      this.championKeyToId.set(champ.key.toLowerCase(), champ.id);
      this.championNameToId.set(champ.name.toLowerCase(), champ.id);
    }
  }

  getCached(): StaticGameData | null {
    return this.cached;
  }

  async load(language: 'pl_PL' | 'en_US' = 'pl_PL', forceRefresh = false): Promise<StaticGameData> {
    if (
      !forceRefresh &&
      this.cached &&
      this.cached.language === language &&
      Boolean(this.cached.champions[103]?.moveSpeed)
    ) {
      return this.cached;
    }

    let version = '16.24.1';
    try {
      const versions = await fetchJson<string[]>('https://ddragon.leagueoflegends.com/api/versions.json');
      if (Array.isArray(versions) && versions.length > 0) {
        version = versions[0];
      }
    } catch {
      if (this.cached) return this.cached;
    }

    if (
      !forceRefresh &&
      this.cached &&
      this.cached.version === version &&
      this.cached.language === language &&
      Boolean(this.cached.champions[103]?.moveSpeed)
    ) {
      return this.cached;
    }

    const base = `https://ddragon.leagueoflegends.com/cdn/${version}/data/${language}`;
    const [champRaw, itemRaw, spellRaw, runesRaw] = await Promise.all([
      fetchJson<{ data: Record<string, any> }>(`${base}/champion.json`),
      fetchJson<{ data: Record<string, any> }>(`${base}/item.json`),
      fetchJson<{ data: Record<string, any> }>(`${base}/summoner.json`),
      fetchJson<any[]>(`${base}/runesReforged.json`),
    ]);

    const champions: Record<number, ChampionStatic> = {};
    for (const entry of Object.values(champRaw.data)) {
      const id = Number(entry.key);
      champions[id] = {
        id,
        key: entry.id,
        name: entry.name,
        title: entry.title,
        iconUrl: `https://ddragon.leagueoflegends.com/cdn/${version}/img/champion/${entry.image.full}`,
        tags: Array.isArray(entry.tags) ? entry.tags : [],
        moveSpeed: Number(entry.stats?.movespeed ?? 330),
      };
    }

    const items: Record<number, ItemStatic> = {};
    for (const [idStr, entry] of Object.entries(itemRaw.data)) {
      const id = Number(idStr);
      items[id] = {
        id,
        name: entry.name,
        plaintext: entry.plaintext || '',
        goldTotal: Number(entry.gold?.total ?? 0),
        goldSell: Number(entry.gold?.sell ?? 0),
        iconUrl: `https://ddragon.leagueoflegends.com/cdn/${version}/img/item/${id}.png`,
        purchasable: Boolean(entry.gold?.purchasable ?? true),
        flatMoveSpeed: Number(entry.stats?.FlatMovementSpeedMod ?? 0),
        percentMoveSpeed: Number(entry.stats?.PercentMovementSpeedMod ?? 0),
      };
    }

    const spells: Record<number, SpellStatic> = {};
    for (const entry of Object.values(spellRaw.data)) {
      const id = Number(entry.key);
      spells[id] = {
        id,
        key: entry.id,
        name: entry.name,
        iconUrl: `https://ddragon.leagueoflegends.com/cdn/${version}/img/spell/${entry.image.full}`,
      };
    }

    const runeTrees: RuneTreeStatic[] = (Array.isArray(runesRaw) ? runesRaw : []).map((tree: any) => ({
      id: Number(tree.id),
      key: String(tree.key),
      name: String(tree.name),
      iconUrl: `https://ddragon.leagueoflegends.com/cdn/img/${tree.icon}`,
      slots: (Array.isArray(tree.slots) ? tree.slots : []).map((slot: any) => ({
        runes: (Array.isArray(slot.runes) ? slot.runes : []).map((r: any) => ({
          id: Number(r.id),
          key: String(r.key),
          name: String(r.name),
          shortDesc: String(r.shortDesc || '').replace(/<[^>]+>/g, ''),
          iconUrl: `https://ddragon.leagueoflegends.com/cdn/img/${r.icon}`,
        })),
      })),
    }));

    const data: StaticGameData = {
      version,
      language,
      champions,
      items,
      spells,
      runeTrees,
      statShards: language === 'en_US' ? STAT_SHARDS_EN : STAT_SHARDS_PL,
    };

    this.cached = data;
    this.rebuildIndexes(data);

    if (this.cachePath) {
      try {
        fs.mkdirSync(path.dirname(this.cachePath), { recursive: true });
        fs.writeFileSync(this.cachePath, JSON.stringify(data), 'utf-8');
      } catch {
        // Non-fatal
      }
    }

    return data;
  }

  getChampionName(championId: number): string {
    return this.cached?.champions[championId]?.name || `Champion #${championId}`;
  }

  resolveChampionIdByName(name: string): number {
    if (!name) return 0;
    const normalized = name.toLowerCase().trim();
    const byName = this.championNameToId.get(normalized);
    if (byName) return byName;
    const byKey = this.championKeyToId.get(normalized.replace(/[^a-z0-9]/g, ''));
    if (byKey) return byKey;
    return 0;
  }

  getItemGoldTotal(itemId: number): number {
    return this.cached?.items[itemId]?.goldTotal ?? 0;
  }

  getChampionBaseMoveSpeed(championId: number): number {
    return this.cached?.champions[championId]?.moveSpeed ?? 330;
  }

  getItemFlatMoveSpeed(itemId: number): number {
    return this.cached?.items[itemId]?.flatMoveSpeed ?? 0;
  }

  getItemPercentMoveSpeed(itemId: number): number {
    return this.cached?.items[itemId]?.percentMoveSpeed ?? 0;
  }
}

/**
 * Guarantees exact LCU rune page perk ordering:
 * [keystone, primaryRow1, primaryRow2, primaryRow3, secondaryA, secondaryB, shard1, shard2, shard3]
 */
export function normalizePerkIdsForLcu(
  runeTrees: RuneTreeStatic[],
  primaryStyleId: number,
  subStyleId: number,
  rawPerks: number[],
  rawShards: (number | string)[]
): { selectedPerkIds: number[]; statShardIds: number[] } {
  const primaryTree = runeTrees.find((t) => t.id === primaryStyleId);
  const subTree = runeTrees.find((t) => t.id === subStyleId);
  const perkSet = new Set(rawPerks.map(Number));

  const primaryOrdered: number[] = [];
  if (primaryTree) {
    for (let slotIdx = 0; slotIdx < Math.min(4, primaryTree.slots.length); slotIdx += 1) {
      const slot = primaryTree.slots[slotIdx];
      const found = slot.runes.find((r) => perkSet.has(r.id));
      primaryOrdered.push(found ? found.id : slot.runes[0]?.id ?? 0);
    }
  } else {
    primaryOrdered.push(...rawPerks.slice(0, 4).map(Number));
  }

  const secondaryOrdered: number[] = [];
  if (subTree) {
    for (let slotIdx = 1; slotIdx < Math.min(4, subTree.slots.length); slotIdx += 1) {
      const slot = subTree.slots[slotIdx];
      const found = slot.runes.find((r) => perkSet.has(r.id));
      if (found) {
        secondaryOrdered.push(found.id);
      }
    }
    if (secondaryOrdered.length < 2) {
      for (let slotIdx = 1; slotIdx < Math.min(4, subTree.slots.length) && secondaryOrdered.length < 2; slotIdx += 1) {
        const candidate = subTree.slots[slotIdx].runes[0]?.id;
        if (candidate && !secondaryOrdered.includes(candidate)) {
          secondaryOrdered.push(candidate);
        }
      }
    }
  } else {
    secondaryOrdered.push(...rawPerks.slice(4, 6).map(Number));
  }

  const normalizedShards = rawShards
    .map((s) => Number(s))
    .filter((n) => Number.isFinite(n) && n > 0)
    .slice(0, 3);

  while (normalizedShards.length < 3) {
    normalizedShards.push(normalizedShards.length === 2 ? 5001 : 5008);
  }

  return {
    selectedPerkIds: [
      ...primaryOrdered.slice(0, 4),
      ...secondaryOrdered.slice(0, 2),
      ...normalizedShards.slice(0, 3),
    ],
    statShardIds: normalizedShards.slice(0, 3),
  };
}
