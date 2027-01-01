import https from 'https';
import { LiveGameGoldState, LiveGoldLaneDiff, LiveGoldPlayer, RoleKey } from '../../src/shared/types';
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
    source: 'none',
  };
}

export function calculateLiveGoldFromPayload(
  payload: any,
  ddragon: DataDragonService
): LiveGameGoldState {
  const allPlayers: any[] = Array.isArray(payload?.allPlayers) ? payload.allPlayers : [];
  if (allPlayers.length === 0) return emptyLiveGoldState();

  const activeName = String(
    payload?.activePlayer?.riotId ||
      payload?.activePlayer?.summonerName ||
      payload?.activePlayer?.riotIdGameName ||
      ''
  ).toLowerCase();
  const activeGameNameOnly = String(payload?.activePlayer?.riotIdGameName || '').toLowerCase();

  const mapped: LiveGoldPlayer[] = allPlayers.map((p) => {
    const rawItems: any[] = Array.isArray(p.items) ? p.items : [];
    const items = rawItems.map((item) => {
      const id = Number(item.itemID ?? 0);
      const count = Math.max(1, Number(item.count ?? 1));
      const unitGold = ddragon.getItemGoldTotal(id);
      return {
        id,
        count,
        goldTotal: unitGold * count,
      };
    });
    const itemGold = items.reduce((sum, it) => sum + it.goldTotal, 0);
    const pos = String(p.position || '').toUpperCase();
    const posInfo = POSITION_TO_ROLE[pos];
    const champName = String(p.championName || '');
    const riotId = String(p.riotId || p.summonerName || champName);

    return {
      riotId,
      summonerName: String(p.summonerName || riotId),
      championName: champName,
      championId: ddragon.resolveChampionIdByName(champName),
      team: p.team === 'CHAOS' ? 'CHAOS' : 'ORDER',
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
      isLocalPlayer:
        (activeName !== '' && riotId.toLowerCase() === activeName) ||
        (activeGameNameOnly !== '' && riotId.toLowerCase().split('#')[0] === activeGameNameOnly),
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
    gameTime: Number(payload?.gameData?.gameTime ?? 0),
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

  constructor(ddragon: DataDragonService, onUpdate: (state: LiveGameGoldState) => void) {
    this.ddragon = ddragon;
    this.onUpdate = onUpdate;
  }

  start(): void {
    if (this.timer) return;
    const tick = async () => {
      try {
        const payload = await fetchLocalLiveClientJson();
        const state = calculateLiveGoldFromPayload(payload, this.ddragon);
        this.lastActive = state.isActive;
        this.onUpdate(state);
      } catch {
        if (this.lastActive) {
          this.lastActive = false;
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
    if (this.lastActive) {
      this.lastActive = false;
      this.onUpdate(emptyLiveGoldState());
    }
  }
}
