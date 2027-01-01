import https from 'https';
import {
  LiveGameGoldState,
  LiveGoldLaneDiff,
  LiveGoldPlayer,
  LiveGoldPlayerItem,
  RoleKey,
} from '../../src/shared/types';
import { DataDragonService } from './dataDragon';

const localHttpsAgent = new https.Agent({ rejectUnauthorized: false });

const POSITION_TO_ROLE: Record<string, { role: RoleKey; label: string; order: number }> = {
  TOP: { role: 'top', label: 'TOP', order: 0 },
  JUNGLE: { role: 'jungle', label: 'JNG', order: 1 },
  MIDDLE: { role: 'mid', label: 'MID', order: 2 },
  BOTTOM: { role: 'adc', label: 'ADC', order: 3 },
  UTILITY: { role: 'support', label: 'SUPP', order: 4 },
};

export function emptyLiveGoldState(): LiveGameGoldState {
  return {
    isActive: false,
    gameTime: 0,
    gameMode: '',
    blueTotalGold: 0,
    redTotalGold: 0,
    totalDiff: 0,
    localPlayerTeam: 'ORDER',
    lanes: [],
    activePlayerChampionId: 0,
    activePlayerRole: '',
    activePlayerLevel: 0,
    activePlayerAbilities: { Q: 0, W: 0, E: 0, R: 0 },
    activePlayerSpentSkillPoints: 0,
    activePlayerHasHiddenQuestTier2Boots: false,
    source: 'none',
  };
}

const BOOT_ITEM_IDS = new Set<number>([
  1001, 2422, 3006, 3008, 3009, 3010, 3020, 3047, 3111, 3117, 3158,
  3170, 3171, 3172, 3173, 3174, 3175, 3176,
]);

export const TIER2_OR_3_BOOT_IDS = new Set<number>([
  3006, 3008, 3009, 3010, 3020, 3047, 3111, 3117, 3158,
  3170, 3171, 3172, 3173, 3174, 3175, 3176,
]);

export interface RememberedBootEntry {
  item: LiveGoldPlayerItem;
  firstSeenGameTime: number;
  lastSeenGameTime: number;
  confirmed: boolean;
}

/**
 * In Season 16, completing the Bot Lane (ADC) Role Quest moves boots into a
 * dedicated 7th role-bound slot (slot 8) that Riot's Live Client Data API
 * (port 2999) omits from `allPlayers[].items`. We remember confirmed ADC boots
 * AND also detect Tier-2 boots purchased/upgraded directly inside the hidden
 * slot via `activePlayer.championStats.moveSpeed`.
 */
export class AdcQuestBootMemory {
  private entries = new Map<string, RememberedBootEntry>();
  private lastGameTime = -1;
  private hiddenTier2StartAt = -1;
  private hiddenTier2Confirmed = false;
  private recommendedBootId = 3006;

  reset(): void {
    this.entries.clear();
    this.lastGameTime = -1;
    this.hiddenTier2StartAt = -1;
    this.hiddenTier2Confirmed = false;
  }

  setRecommendedBootId(bootId: number): void {
    if (TIER2_OR_3_BOOT_IDS.has(bootId)) {
      this.recommendedBootId = bootId;
    }
  }

  syncGameTime(gameTime: number): void {
    if (this.lastGameTime > 0 && gameTime < this.lastGameTime - 10) {
      this.entries.clear();
      this.hiddenTier2StartAt = -1;
      this.hiddenTier2Confirmed = false;
    }
    this.lastGameTime = gameTime;
  }

  resolveForPlayer(
    playerKey: string,
    isAdc: boolean,
    items: LiveGoldPlayerItem[],
    gameTime: number
  ): LiveGoldPlayerItem | null {
    if (!isAdc) return null;
    const liveBoot = items.find((it) => BOOT_ITEM_IDS.has(it.id));
    const prev = this.entries.get(playerKey);

    if (liveBoot) {
      if (prev && prev.item.id === liveBoot.id) {
        prev.item = { ...liveBoot };
        prev.lastSeenGameTime = gameTime;
        if (gameTime - prev.firstSeenGameTime >= 20) {
          prev.confirmed = true;
        }
      } else {
        const upgradedFromConfirmed = Boolean(
          prev?.confirmed && liveBoot.goldTotal >= prev.item.goldTotal
        );
        this.entries.set(playerKey, {
          item: { ...liveBoot },
          firstSeenGameTime: gameTime,
          lastSeenGameTime: gameTime,
          confirmed: upgradedFromConfirmed,
        });
      }
      return null; // Already present in live API items — never double-count
    }

    if (prev) {
      if (prev.confirmed && gameTime >= 240) {
        return { ...prev.item };
      }
      // Disappeared before being confirmed (e.g. quick shop Undo)
      if (!prev.confirmed) {
        this.entries.delete(playerKey);
      }
    }
    return null;
  }

  evaluateLocalAdcHiddenTier2Boots(
    isLocalAdc: boolean,
    championId: number,
    items: LiveGoldPlayerItem[],
    liveMoveSpeed: number,
    gameTime: number,
    ddragon: DataDragonService
  ): { confirmed: boolean; inferredBoot: LiveGoldPlayerItem | null } {
    if (!isLocalAdc) {
      return { confirmed: false, inferredBoot: null };
    }
    if (items.some((it) => TIER2_OR_3_BOOT_IDS.has(it.id))) {
      this.hiddenTier2StartAt = -1;
      this.hiddenTier2Confirmed = false;
      return { confirmed: false, inferredBoot: null };
    }
    if (gameTime < 420 || liveMoveSpeed <= 0) {
      return { confirmed: false, inferredBoot: null };
    }

    const baseMs = ddragon.getChampionBaseMoveSpeed(championId);
    const nonBootItems = items.filter((it) => !BOOT_ITEM_IDS.has(it.id));
    const visibleFlatMs = nonBootItems.reduce((s, it) => s + ddragon.getItemFlatMoveSpeed(it.id), 0);
    const visiblePctMs = nonBootItems.reduce((s, it) => s + ddragon.getItemPercentMoveSpeed(it.id), 0);
    const expectedWithoutBoots = (baseMs + visibleFlatMs) * (1 + visiblePctMs);

    // Miss Fortune W (Strut) grants up to +95 OOC MS, so require +105 for MF (champ 21) vs +40 for other ADCs.
    const isMf = championId === 21;
    const highThreshold = isMf ? 105 : 40;
    const resetThreshold = isMf ? 95 : 34;

    if (liveMoveSpeed >= expectedWithoutBoots + highThreshold) {
      if (this.hiddenTier2StartAt < 0) {
        this.hiddenTier2StartAt = gameTime;
      }
      if (gameTime - this.hiddenTier2StartAt >= 10) {
        this.hiddenTier2Confirmed = true;
      }
    } else if (liveMoveSpeed < expectedWithoutBoots + resetThreshold) {
      this.hiddenTier2StartAt = -1;
      this.hiddenTier2Confirmed = false;
    }

    if (this.hiddenTier2Confirmed) {
      const inferredBoot: LiveGoldPlayerItem = {
        id: this.recommendedBootId,
        count: 1,
        goldTotal: ddragon.getItemGoldTotal(this.recommendedBootId) || 1000,
      };
      return { confirmed: true, inferredBoot };
    }
    return { confirmed: false, inferredBoot: null };
  }
}

export function calculateLiveGoldFromPayload(
  payload: any,
  ddragon: DataDragonService,
  bootMemory?: AdcQuestBootMemory
): LiveGameGoldState {
  const allPlayers: any[] = Array.isArray(payload?.allPlayers) ? payload.allPlayers : [];
  if (allPlayers.length === 0) return emptyLiveGoldState();

  const gameTime = Number(payload?.gameData?.gameTime ?? 0);
  bootMemory?.syncGameTime(gameTime);

  const activeName = String(
    payload?.activePlayer?.riotId ||
      payload?.activePlayer?.summonerName ||
      payload?.activePlayer?.riotIdGameName ||
      ''
  ).toLowerCase();
  const activeGameNameOnly = String(payload?.activePlayer?.riotIdGameName || '').toLowerCase();
  const activeMoveSpeed = Number(payload?.activePlayer?.championStats?.moveSpeed ?? 0);
  let activePlayerHasHiddenQuestTier2Boots = false;

  const mapped: LiveGoldPlayer[] = allPlayers.map((p) => {
    const rawItems: any[] = Array.isArray(p.items) ? p.items : [];
    let items: LiveGoldPlayerItem[] = rawItems.map((item) => {
      const id = Number(item.itemID ?? 0);
      const count = Math.max(1, Number(item.count ?? 1));
      const unitGold = ddragon.getItemGoldTotal(id);
      return {
        id,
        count,
        goldTotal: unitGold * count,
      };
    });
    const pos = String(p.position || '').toUpperCase();
    const posInfo = POSITION_TO_ROLE[pos];
    const champName = String(p.championName || '');
    const championId = ddragon.resolveChampionIdByName(champName);
    const riotId = String(p.riotId || p.summonerName || champName);
    const team: 'ORDER' | 'CHAOS' = p.team === 'CHAOS' ? 'CHAOS' : 'ORDER';
    const isLocalPlayer =
      (activeName !== '' && riotId.toLowerCase() === activeName) ||
      (activeGameNameOnly !== '' && riotId.toLowerCase().split('#')[0] === activeGameNameOnly);

    const restoredBoot = bootMemory?.resolveForPlayer(
      `${team}:${riotId.toLowerCase()}`,
      pos === 'BOTTOM',
      items,
      gameTime
    );
    if (restoredBoot) {
      items.push(restoredBoot);
    }

    const hiddenTier2 = bootMemory?.evaluateLocalAdcHiddenTier2Boots(
      isLocalPlayer && pos === 'BOTTOM',
      championId,
      items,
      activeMoveSpeed,
      gameTime,
      ddragon
    );
    if (hiddenTier2?.confirmed) {
      activePlayerHasHiddenQuestTier2Boots = true;
      if (hiddenTier2.inferredBoot && !items.some((it) => TIER2_OR_3_BOOT_IDS.has(it.id))) {
        // Avoid double-counting remembered Tier-1 boots (1001 / 2422) alongside inferred Tier-2 boots
        items = items.filter((it) => it.id !== 1001 && it.id !== 2422);
        items.push(hiddenTier2.inferredBoot);
      }
    }

    const itemGold = items.reduce((sum, it) => sum + it.goldTotal, 0);

    return {
      riotId,
      summonerName: String(p.summonerName || riotId),
      championName: champName,
      championId,
      team,
      position: pos,
      role: posInfo?.role ?? '',
      level: Number(p.level ?? 1),
      kills: Number(p.scores?.kills ?? 0),
      deaths: Number(p.scores?.deaths ?? 0),
      assists: Number(p.scores?.assists ?? 0),
      creepScore: Number(p.scores?.creepScore ?? 0),
      itemGold,
      items,
      isDead: Boolean(p.isDead),
      isLocalPlayer,
    };
  });

  const blueTeam = mapped.filter((p) => p.team === 'ORDER');
  const redTeam = mapped.filter((p) => p.team === 'CHAOS');

  const hasStandardPositions =
    blueTeam.every((p) => Boolean(POSITION_TO_ROLE[p.position])) &&
    redTeam.every((p) => Boolean(POSITION_TO_ROLE[p.position]));

  const lanes: LiveGoldLaneDiff[] = [];
  if (hasStandardPositions && blueTeam.length > 0 && redTeam.length > 0) {
    const order = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'];
    order.forEach((posKey, slot) => {
      const b = blueTeam.find((p) => p.position === posKey) || null;
      const r = redTeam.find((p) => p.position === posKey) || null;
      lanes.push({
        slot,
        label: POSITION_TO_ROLE[posKey].label,
        blue: b,
        red: r,
        diff: (b?.itemGold ?? 0) - (r?.itemGold ?? 0),
      });
    });
  } else {
    const maxLen = Math.max(blueTeam.length, redTeam.length, 5);
    for (let i = 0; i < maxLen; i += 1) {
      const b = blueTeam[i] || null;
      const r = redTeam[i] || null;
      if (!b && !r) continue;
      lanes.push({
        slot: i,
        label: `#${i + 1}`,
        blue: b,
        red: r,
        diff: (b?.itemGold ?? 0) - (r?.itemGold ?? 0),
      });
    }
  }

  const blueTotalGold = blueTeam.reduce((sum, p) => sum + p.itemGold, 0);
  const redTotalGold = redTeam.reduce((sum, p) => sum + p.itemGold, 0);

  const localPlayer = mapped.find((p) => p.isLocalPlayer);
  const abilitiesRaw = payload?.activePlayer?.abilities || {};
  const qLvl = Number(abilitiesRaw?.Q?.abilityLevel ?? 0);
  const wLvl = Number(abilitiesRaw?.W?.abilityLevel ?? 0);
  const eLvl = Number(abilitiesRaw?.E?.abilityLevel ?? 0);
  const rLvl = Number(abilitiesRaw?.R?.abilityLevel ?? 0);
  const spentSkillPoints = qLvl + wLvl + eLvl + rLvl;
  const activePlayerLevel = Number(payload?.activePlayer?.level ?? localPlayer?.level ?? 0);

  return {
    isActive: true,
    gameTime,
    gameMode: String(payload?.gameData?.gameMode ?? 'CLASSIC'),
    blueTotalGold,
    redTotalGold,
    totalDiff: blueTotalGold - redTotalGold,
    localPlayerTeam: localPlayer?.team === 'CHAOS' ? 'CHAOS' : 'ORDER',
    lanes,
    activePlayerChampionId: localPlayer?.championId ?? 0,
    activePlayerRole: localPlayer?.role ?? '',
    activePlayerLevel,
    activePlayerAbilities: { Q: qLvl, W: wLvl, E: eLvl, R: rLvl },
    activePlayerSpentSkillPoints: spentSkillPoints,
    activePlayerHasHiddenQuestTier2Boots,
    source: 'liveclient',
  };
}

function fetchLocalLiveClientJson(): Promise<any> {
  return new Promise((resolve, reject) => {
    const req = https.request(
      {
        hostname: '127.0.0.1',
        port: 2999,
        path: '/liveclientdata/allgamedata',
        method: 'GET',
        agent: localHttpsAgent,
        timeout: 1200,
      },
      (res) => {
        if ((res.statusCode ?? 500) >= 400) {
          res.resume();
          reject(new Error(`HTTP ${res.statusCode}`));
          return;
        }
        let body = '';
        res.setEncoding('utf-8');
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => {
          try {
            resolve(JSON.parse(body));
          } catch (err) {
            reject(err);
          }
        });
      }
    );
    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy(new Error('timeout'));
    });
    req.end();
  });
}

export class LiveClientApiPoller {
  private timer: NodeJS.Timeout | null = null;
  private ddragon: DataDragonService;
  private onUpdate: (state: LiveGameGoldState) => void;
  private lastActive = false;
  private bootMemory = new AdcQuestBootMemory();

  constructor(ddragon: DataDragonService, onUpdate: (state: LiveGameGoldState) => void) {
    this.ddragon = ddragon;
    this.onUpdate = onUpdate;
  }

  setRecommendedBootId(bootId: number): void {
    this.bootMemory.setRecommendedBootId(bootId);
  }

  start(): void {
    if (this.timer) return;
    const tick = async () => {
      try {
        const payload = await fetchLocalLiveClientJson();
        const state = calculateLiveGoldFromPayload(payload, this.ddragon, this.bootMemory);
        this.lastActive = state.isActive;
        this.onUpdate(state);
      } catch {
        if (this.lastActive) {
          this.lastActive = false;
          this.bootMemory.reset();
          this.onUpdate(emptyLiveGoldState());
        }
      }
    };
    void tick();
    this.timer = setInterval(() => void tick(), 1500);
  }

  stop(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.bootMemory.reset();
    if (this.lastActive) {
      this.lastActive = false;
      this.onUpdate(emptyLiveGoldState());
    }
  }
}
