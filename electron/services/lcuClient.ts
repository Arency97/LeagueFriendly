import https from 'https';
import { execFile } from 'child_process';
import WebSocket from 'ws';
import {
  AfterGamePlayer,
  AfterGameSummary,
  ChampionBuild,
  GameflowPhase,
  ImportStatus,
  LcuStatus,
  LiveGameGoldState,
  LobbyPlayer,
  LobbyState,
  RoleKey,
} from '../../src/shared/types';
import { analyzePlaystyle, SimpleMatchRecord } from './playstyleAnalyzer';
import { DataDragonService } from './dataDragon';
import { RiotApiService } from './riotApi';

const localHttpsAgent = new https.Agent({ rejectUnauthorized: false });

const QUEUE_NAMES: Record<number, string> = {
  400: 'Normal Draft',
  420: 'Ranked Solo/Duo',
  430: 'Normal Blind',
  440: 'Ranked Flex',
  450: 'ARAM',
  490: 'Quickplay',
  700: 'Clash',
  900: 'URF',
  1700: 'Arena',
};

function mapPosition(pos: string | undefined, isAram = false): RoleKey | '' {
  if (isAram) return 'aram';
  switch (String(pos || '').toLowerCase()) {
    case 'top':
      return 'top';
    case 'jungle':
      return 'jungle';
    case 'middle':
    case 'mid':
      return 'mid';
    case 'bottom':
    case 'adc':
      return 'adc';
    case 'utility':
    case 'support':
      return 'support';
    default:
      return '';
  }
}

const LANE_SORT_ORDER: Record<string, number> = {
  top: 0,
  jungle: 1,
  mid: 2,
  adc: 3,
  support: 4,
  aram: 5,
  '': 6,
};

function sortTeamByLane(players: LobbyPlayer[]): LobbyPlayer[] {
  for (const p of players) {
    if (!p.assignedPosition && (p.spell1Id === 11 || p.spell2Id === 11)) {
      p.assignedPosition = 'jungle';
    }
  }
  return [...players].sort(
    (a, b) => (LANE_SORT_ORDER[a.assignedPosition] ?? 6) - (LANE_SORT_ORDER[b.assignedPosition] ?? 6)
  );
}

/**
 * Extracts end-of-game item IDs from an LCU eog-stats-block player entry.
 * LCU exposes `player.items` (0..5 main slots, 6 trinket, optional 7 role-bound slot),
 * while legacy payloads/match-history may use `player.stats.ITEM0..ITEM6` or `item0..item6`.
 */
export function extractEogPlayerItems(player: any): number[] {
  const s = player?.stats || {};
  let base: number[] = [];

  if (Array.isArray(player?.items) && player.items.length > 0) {
    base = player.items.slice(0, 8).map((x: any) => Number(x || 0));
  } else {
    const fromStats = [
      s.ITEM0 ?? s.item0,
      s.ITEM1 ?? s.item1,
      s.ITEM2 ?? s.item2,
      s.ITEM3 ?? s.item3,
      s.ITEM4 ?? s.item4,
      s.ITEM5 ?? s.item5,
      s.ITEM6 ?? s.item6,
    ].map((x) => Number(x || 0));
    if (fromStats.some((id) => id > 0)) {
      base = fromStats;
    }
  }

  // Pad at least 7 slots (0..5 main inventory + 6 trinket)
  while (base.length < 7) base.push(0);

  // Preserve Season 16 role-bound 7th item (e.g. ADC quest boots) at index 7 if present
  const roleBound = Number(
    player?.roleBoundItem ??
      s.ROLE_BOUND_ITEM ??
      s.roleBoundItem ??
      base[7] ??
      0
  );
  if (roleBound > 0) {
    base[7] = roleBound;
  } else if (base.length > 7 && base[7] === 0) {
    base = base.slice(0, 7);
  }
  return base;
}

export function emptyLobbyState(phase: GameflowPhase = 'None'): LobbyState {
  return {
    queueId: 0,
    queueName: '',
    isRankedRestricted: false,
    phase,
    myChampionId: 0,
    myRole: 'mid',
    allies: [],
    enemies: [],
    bansBlue: [],
    bansRed: [],
    source: 'none',
  };
}

interface LcuCredentials {
  port: number;
  token: string;
}

export interface LcuCallbacks {
  onStatusChange: (status: LcuStatus) => void;
  onLobbyChange: (lobby: LobbyState) => void;
  onMyChampionHovered?: (championId: number, role: RoleKey) => void;
  onMyChampionSelected: (championId: number, role: RoleKey) => void;
  onAfterGame: (summary: AfterGameSummary) => void;
}

export class LcuClientService {
  private creds: LcuCredentials | null = null;
  private ws: WebSocket | null = null;
  private pollTimer: NodeJS.Timeout | null = null;
  private connecting = false;
  private ddragon: DataDragonService;
  private callbacks: LcuCallbacks;
  private status: LcuStatus = {
    connected: false,
    phase: 'None',
    summonerName: '',
    summonerId: 0,
    puuid: '',
    inGameLiveApi: false,
  };
  private currentQueueId = 0;
  private lastChampSelectSignature = '';
  private lastHoveredSignature = '';
  private lastEogGameId = '';
  private scoutCache: Map<string, Partial<LobbyPlayer>> = new Map();
  private riotApi: RiotApiService;
  private spectatorInFlight = false;
  private inGameScoutKey = '';
  private inGameScouted = false;
  private liveFallbackTried = false;
  private liveRoleHints: Map<number, RoleKey> = new Map();

  constructor(ddragon: DataDragonService, riotApi: RiotApiService, callbacks: LcuCallbacks) {
    this.ddragon = ddragon;
    this.riotApi = riotApi;
    this.callbacks = callbacks;
  }

  setRiotApiConfig(apiKey: string, region: string): void {
    this.riotApi.configure(apiKey, region);
  }

  setInGameLiveApi(active: boolean): void {
    if (this.status.inGameLiveApi !== active) {
      this.status = { ...this.status, inGameLiveApi: active };
      this.callbacks.onStatusChange(this.getStatus());
    }
  }

  getStatus(): LcuStatus {
    return { ...this.status };
  }

  start(): void {
    if (this.pollTimer) return;
    void this.tryConnect();
    this.pollTimer = setInterval(() => {
      if (!this.creds) {
        void this.tryConnect();
      }
    }, 3500);
  }

  stop(): void {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    this.disconnect();
  }

  private disconnect(): void {
    if (this.ws) {
      try {
        this.ws.removeAllListeners();
        this.ws.close();
      } catch {
        // Ignore
      }
      this.ws = null;
    }
    this.creds = null;
    this.lastChampSelectSignature = '';
    this.lastHoveredSignature = '';
    this.scoutCache.clear();
    if (this.status.connected) {
      this.status = {
        connected: false,
        phase: 'None',
        summonerName: '',
        summonerId: 0,
        puuid: '',
        inGameLiveApi: this.status.inGameLiveApi,
      };
      this.callbacks.onStatusChange(this.getStatus());
      this.callbacks.onLobbyChange(emptyLobbyState('None'));
    }
  }

  private findCredentials(): Promise<LcuCredentials | null> {
    if (process.platform !== 'win32') return Promise.resolve(null);
    return new Promise((resolve) => {
      execFile(
        'powershell.exe',
        [
          '-NoProfile',
          '-ExecutionPolicy',
          'Bypass',
          '-Command',
          "Get-CimInstance Win32_Process -Filter \"Name='LeagueClientUx.exe'\" | Select-Object -First 1 -ExpandProperty CommandLine",
        ],
        { timeout: 4000, windowsHide: true },
        (err, stdout) => {
          if (err || !stdout) {
            resolve(null);
            return;
          }
          const portMatch = stdout.match(/--app-port=([0-9]+)/);
          const tokenMatch = stdout.match(/--remoting-auth-token=([A-Za-z0-9_-]+)/);
          if (portMatch && tokenMatch) {
            resolve({ port: Number(portMatch[1]), token: tokenMatch[1] });
          } else {
            resolve(null);
          }
        }
      );
    });
  }

  private async tryConnect(): Promise<void> {
    if (this.connecting || this.creds) return;
    this.connecting = true;
    try {
      const creds = await this.findCredentials();
      if (!creds) return;
      this.creds = creds;

      const summoner = await this.request<any>('GET', '/lol-summoner/v1/current-summoner');
      const phase = await this.request<GameflowPhase>('GET', '/lol-gameflow/v1/gameflow-phase').catch(
        () => 'None' as GameflowPhase
      );

      this.status = {
        connected: true,
        phase: phase || 'None',
        summonerName: String(summoner?.gameName || summoner?.displayName || 'Przywoływacz'),
        summonerId: Number(summoner?.summonerId ?? 0),
        puuid: String(summoner?.puuid || ''),
        inGameLiveApi: this.status.inGameLiveApi,
      };
      this.callbacks.onStatusChange(this.getStatus());

      // Auto-detect actual LoL platform region (e.g. EUN1 vs EUW1) so Riot API never hits the wrong shard
      void this.detectRegionFromLcu();

      this.openWebSocket(creds);
      await this.refreshPhaseState(this.status.phase);
    } catch {
      this.disconnect();
    } finally {
      this.connecting = false;
    }
  }

  private openWebSocket(creds: LcuCredentials): void {
    const auth = Buffer.from(`riot:${creds.token}`).toString('base64');
    const ws = new WebSocket(`wss://127.0.0.1:${creds.port}/`, {
      headers: { Authorization: `Basic ${auth}` },
      rejectUnauthorized: false,
    });
    this.ws = ws;

    ws.on('open', () => {
      ws.send(JSON.stringify([5, 'OnJsonApiEvent']));
    });

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(String(raw));
        if (!Array.isArray(msg) || msg[0] !== 8 || !msg[2]) return;
        const { uri, data } = msg[2] as { uri: string; eventType: string; data: any };
        if (uri === '/lol-gameflow/v1/gameflow-phase' && typeof data === 'string') {
          this.status = { ...this.status, phase: data as GameflowPhase };
          this.callbacks.onStatusChange(this.getStatus());
          void this.refreshPhaseState(data as GameflowPhase);
        } else if (uri === '/lol-champ-select/v1/session' && data) {
          void this.handleChampSelectSession(data);
        } else if (uri === '/lol-end-of-game/v1/eog-stats-block' && data) {
          this.handleEndOfGameBlock(data);
        }
      } catch {
        // Ignore non-JSON frames
      }
    });

    ws.on('close', () => {
      this.disconnect();
    });

    ws.on('error', () => {
      // Close event handles cleanup
    });
  }

  request<T>(method: string, path: string, body?: any): Promise<T> {
    if (!this.creds) return Promise.reject(new Error('LCU not connected'));
    const auth = Buffer.from(`riot:${this.creds.token}`).toString('base64');
    const payload = body !== undefined ? JSON.stringify(body) : undefined;

    return new Promise((resolve, reject) => {
      const req = https.request(
        {
          hostname: '127.0.0.1',
          port: this.creds!.port,
          path,
          method,
          agent: localHttpsAgent,
          headers: {
            Authorization: `Basic ${auth}`,
            Accept: 'application/json',
            ...(payload !== undefined
              ? {
                  'Content-Type': 'application/json',
                  'Content-Length': Buffer.byteLength(payload),
                }
              : {}),
          },
          timeout: 6000,
        },
        (res) => {
          let data = '';
          res.setEncoding('utf-8');
          res.on('data', (chunk) => {
            data += chunk;
          });
          res.on('end', () => {
            if ((res.statusCode ?? 500) >= 400) {
              reject(new Error(`LCU ${method} ${path} -> HTTP ${res.statusCode}: ${data.slice(0, 200)}`));
              return;
            }
            if (!data) {
              resolve(undefined as T);
              return;
            }
            try {
              resolve(JSON.parse(data) as T);
            } catch {
              resolve(data as unknown as T);
            }
          });
        }
      );
      req.on('error', reject);
      req.on('timeout', () => req.destroy(new Error('LCU timeout')));
      if (payload !== undefined) req.write(payload);
      req.end();
    });
  }

  private async refreshPhaseState(phase: GameflowPhase): Promise<void> {
    if (phase === 'Lobby' || phase === 'Matchmaking' || phase === 'ReadyCheck') {
      try {
        const lobby = await this.request<any>('GET', '/lol-lobby/v2/lobby');
        this.currentQueueId = Number(lobby?.gameConfig?.queueId ?? 0);
      } catch {
        this.currentQueueId = 0;
      }
      if (phase === 'Lobby') {
        this.lastChampSelectSignature = '';
        this.lastHoveredSignature = '';
      }
    }

    if (phase !== 'ChampSelect') {
      this.lastHoveredSignature = '';
    }

    if (phase === 'ChampSelect') {
      try {
        const gameflow = await this.request<any>('GET', '/lol-gameflow/v1/session');
        if (gameflow?.gameData?.queue?.id) {
          this.currentQueueId = Number(gameflow.gameData.queue.id);
        }
      } catch {
        // Keep previous queueId
      }
      try {
        const session = await this.request<any>('GET', '/lol-champ-select/v1/session');
        if (session) await this.handleChampSelectSession(session);
      } catch {
        // Ignore if session just closed
      }
    } else if (phase === 'InProgress' || phase === 'Reconnect') {
      void this.scoutInProgressGame();
    } else if (phase === 'None' || phase === 'Lobby') {
      this.inGameScoutKey = '';
      this.inGameScouted = false;
      this.liveFallbackTried = false;
      this.callbacks.onLobbyChange(emptyLobbyState(phase));
    } else if (phase === 'EndOfGame' || phase === 'PreEndOfGame') {
      this.inGameScoutKey = '';
      this.inGameScouted = false;
      this.liveFallbackTried = false;
      try {
        const eog = await this.request<any>('GET', '/lol-end-of-game/v1/eog-stats-block');
        if (eog) this.handleEndOfGameBlock(eog);
      } catch {
        // Ignore
      }
    }
  }

  private async detectRegionFromLcu(): Promise<void> {
    try {
      const me = await this.request<any>('GET', '/lol-chat/v1/me');
      if (me?.platformId) {
        this.riotApi.setDetectedRegion(String(me.platformId));
        return;
      }
    } catch {
      // Fallback below
    }
    try {
      const rl = await this.request<any>('GET', '/riotclient/region-locale');
      const region = String(rl?.region || '').toUpperCase();
      const map: Record<string, string> = {
        EUNE: 'EUN1',
        EUW: 'EUW1',
        NA: 'NA1',
        KR: 'KR',
        TR: 'TR1',
        RU: 'RU',
        BR: 'BR1',
        JP: 'JP1',
        OCE: 'OC1',
      };
      if (map[region]) {
        this.riotApi.setDetectedRegion(map[region]);
      }
    } catch {
      // Keep configured region
    }
  }

  /**
   * Public Layer-3 fallback called whenever Live Client Data API (port 2999) is active
   * and Layers 1 & 2 haven't populated in-game player ranks yet.
   */
  public ensureInGameScoutedFromLiveData(liveGold: LiveGameGoldState): void {
    if (liveGold.isActive) {
      for (const lane of liveGold.lanes) {
        if (lane.blue?.championId && lane.blue.role) {
          this.liveRoleHints.set(lane.blue.championId, lane.blue.role);
        }
        if (lane.red?.championId && lane.red.role) {
          this.liveRoleHints.set(lane.red.championId, lane.red.role);
        }
      }
    }
    if (!liveGold.isActive || this.spectatorInFlight || this.inGameScouted || this.liveFallbackTried) {
      return;
    }
    this.liveFallbackTried = true;
    void this.scoutFromLiveClientData(liveGold);
  }

  private async scoutFromLiveClientData(liveGold: LiveGameGoldState): Promise<void> {
    const rawPlayers = liveGold.lanes
      .flatMap((l) => [l.blue, l.red])
      .filter((p): p is NonNullable<typeof p> => Boolean(p));
    if (rawPlayers.length === 0) return;

    this.spectatorInFlight = true;
    try {
      const isAram = String(liveGold.gameMode || '').toUpperCase() === 'ARAM';
      const buildBase = (p: (typeof rawPlayers)[number], idx: number): LobbyPlayer => {
        const [gameName, tagLine] = p.riotId.includes('#') ? p.riotId.split('#') : [p.riotId, ''];
        return {
          cellId: idx,
          team: p.team === 'ORDER' ? 'blue' : 'red',
          summonerId: 0,
          puuid: '',
          displayName: gameName || p.championName,
          tagLine: tagLine || '',
          championId: p.championId,
          assignedPosition: isAram ? 'aram' : p.role,
          spell1Id: 4,
          spell2Id: 14,
          isLocalPlayer: p.isLocalPlayer,
          isHiddenRanked: false,
          summonerLevel: 0,
          tier: 'UNRANKED',
          division: '',
          lp: 0,
          wins: 0,
          losses: 0,
          winRate: 0,
          recentGamesCount: 0,
          avgKills: 0,
          avgDeaths: 0,
          avgAssists: 0,
          avgCsPerMin: 0,
          avgVisionPerMin: 0,
          playstyleTags: [],
        };
      };

      const roster = rawPlayers.map(buildBase);
      const emitRoster = () => {
        const my = roster.find((p) => p.isLocalPlayer);
        this.callbacks.onLobbyChange({
          queueId: isAram ? 450 : 0,
          queueName: isAram ? 'ARAM (na żywo)' : 'Mecz na żywo',
          isRankedRestricted: false,
          phase: 'InProgress',
          myChampionId: my?.championId ?? 0,
          myRole: (my?.assignedPosition as RoleKey) || (isAram ? 'aram' : 'mid'),
          allies: sortTeamByLane(roster.filter((p) => p.team === 'blue')),
          enemies: sortTeamByLane(roster.filter((p) => p.team === 'red')),
          bansBlue: [],
          bansRed: [],
          source: 'lcu',
        });
      };

      emitRoster();

      let anyRankedFound = false;
      for (const player of roster) {
        let puuid = '';
        let summonerId = 0;

        if (this.creds && player.displayName) {
          try {
            const sum = await this.request<any>(
              'GET',
              `/lol-summoner/v1/summoners?name=${encodeURIComponent(
                player.tagLine ? `${player.displayName}#${player.tagLine}` : player.displayName
              )}`
            );
            if (sum?.puuid) {
              puuid = String(sum.puuid);
              summonerId = Number(sum.summonerId ?? 0);
              if (sum.summonerLevel) player.summonerLevel = Number(sum.summonerLevel);
            }
          } catch {
            // Try Riot API account lookup below
          }
        }

        if (!puuid && this.riotApi.isConfigured() && player.displayName && player.tagLine) {
          const acc = await this.riotApi.getAccountByRiotId(player.displayName, player.tagLine);
          if (acc?.puuid) puuid = acc.puuid;
        }

        if (puuid) {
          player.puuid = puuid;
          player.summonerId = summonerId;
          const scouted = await this.scoutPlayer(puuid, summonerId, player.championId, isAram);
          Object.assign(player, scouted);
          if (player.tier && player.tier !== 'UNRANKED') anyRankedFound = true;
          emitRoster();
        }
      }

      if (anyRankedFound) {
        this.inGameScouted = true;
      }
    } finally {
      this.spectatorInFlight = false;
    }
  }

  private async scoutInProgressGame(): Promise<void> {
    if (this.spectatorInFlight) return;
    this.spectatorInFlight = true;
    try {
      // Layer 1: LCU gameflow session (fastest, works in ALL queues including Ranked Solo/Duo!)
      if (this.creds) {
        try {
          const session = await this.request<any>('GET', '/lol-gameflow/v1/session');
          const gameData = session?.gameData;
          const queueId = Number(gameData?.queue?.id ?? this.currentQueueId);
          const isAram = queueId === 450;
          const teamOne: any[] = Array.isArray(gameData?.teamOne) ? gameData.teamOne : [];
          const teamTwo: any[] = Array.isArray(gameData?.teamTwo) ? gameData.teamTwo : [];
          const gameIdKey = String(gameData?.gameId || `${queueId}-${teamOne.length}-${teamTwo.length}`);

          if (teamOne.length > 0 || teamTwo.length > 0) {
            if (this.inGameScouted && this.inGameScoutKey === gameIdKey) {
              return;
            }
            this.inGameScoutKey = gameIdKey;

            const isLocalInTwo = teamTwo.some(
              (p) => p.puuid === this.status.puuid || Number(p.summonerId) === this.status.summonerId
            );
            const rawAllies = isLocalInTwo ? teamTwo : teamOne;
            const rawEnemies = isLocalInTwo ? teamOne : teamTwo;

            const mapRoster = (entry: any, team: 'blue' | 'red', idx: number): LobbyPlayer => {
              const puuid = String(entry?.puuid || '');
              const summonerId = Number(entry?.summonerId ?? 0);
              const rawName = String(
                entry?.riotId || entry?.gameName || entry?.summonerName || `Gracz ${idx + 1}`
              );
              const [gameName, tagLine] = rawName.includes('#')
                ? rawName.split('#')
                : [rawName, String(entry?.tagLine || '')];
              return {
                cellId: idx,
                team,
                summonerId,
                puuid,
                displayName: gameName,
                tagLine,
                championId: Number(entry?.championId ?? 0),
                assignedPosition: mapPosition(entry?.selectedPosition || entry?.position, isAram),
                spell1Id: Number(entry?.spell1Id ?? 4),
                spell2Id: Number(entry?.spell2Id ?? 14),
                isLocalPlayer:
                  (puuid && puuid === this.status.puuid) ||
                  (summonerId > 0 && summonerId === this.status.summonerId),
                isHiddenRanked: false,
                summonerLevel: Number(entry?.summonerLevel ?? 0),
                tier: 'UNRANKED',
                division: '',
                lp: 0,
                wins: 0,
                losses: 0,
                winRate: 0,
                recentGamesCount: 0,
                avgKills: 0,
                avgDeaths: 0,
                avgAssists: 0,
                avgCsPerMin: 0,
                avgVisionPerMin: 0,
                playstyleTags: [],
              };
            };

            const allies = rawAllies.map((e, i) => mapRoster(e, 'blue', i));
            const enemies = rawEnemies.map((e, i) => mapRoster(e, 'red', rawAllies.length + i));
            const myEntry = [...allies, ...enemies].find((p) => p.isLocalPlayer);

            const emit = () => {
              this.callbacks.onLobbyChange({
                queueId,
                queueName: QUEUE_NAMES[queueId] || (isAram ? 'ARAM' : 'Mecz na żywo'),
                isRankedRestricted: false,
                phase: 'InProgress',
                myChampionId: myEntry?.championId ?? 0,
                myRole: (myEntry?.assignedPosition as RoleKey) || (isAram ? 'aram' : 'mid'),
                allies: sortTeamByLane(allies),
                enemies: sortTeamByLane(enemies),
                bansBlue: [],
                bansRed: [],
                source: 'lcu',
              });
            };

            // Resolve real Riot IDs + account levels + live role hints before emitting
            const allPlayers = [...allies, ...enemies];
            await Promise.all(
              allPlayers.map(async (p) => {
                if (!p.assignedPosition && this.liveRoleHints.has(p.championId)) {
                  p.assignedPosition = this.liveRoleHints.get(p.championId)!;
                }
                const isPlaceholder = !p.displayName || /^Gracz\s+\d+$/i.test(p.displayName);
                const needsLevel = !p.summonerLevel;
                if (!isPlaceholder && !needsLevel) return;
                if (p.puuid) {
                  try {
                    const s = await this.request<any>('GET', `/lol-summoner/v2/summoners/puuid/${p.puuid}`);
                    if (s?.summonerLevel) p.summonerLevel = Number(s.summonerLevel);
                    if (isPlaceholder && s?.gameName) {
                      p.displayName = String(s.gameName);
                      p.tagLine = String(s.tagLine || p.tagLine || '');
                      return;
                    }
                    if (isPlaceholder && s?.displayName) {
                      p.displayName = String(s.displayName);
                      return;
                    }
                    if (!isPlaceholder) return;
                  } catch {
                    // Try summonerId or Riot API below
                  }
                }
                if (p.summonerId > 0) {
                  try {
                    const s = await this.request<any>('GET', `/lol-summoner/v1/summoners/${p.summonerId}`);
                    if (s?.summonerLevel) p.summonerLevel = Number(s.summonerLevel);
                    if (isPlaceholder && s?.gameName) {
                      p.displayName = String(s.gameName);
                      p.tagLine = String(s.tagLine || p.tagLine || '');
                      return;
                    }
                    if (isPlaceholder && s?.displayName) {
                      p.displayName = String(s.displayName);
                      return;
                    }
                    if (!isPlaceholder) return;
                  } catch {
                    // Try Riot API below
                  }
                }
                if (isPlaceholder && p.puuid && this.riotApi.isConfigured()) {
                  const acc = await this.riotApi.getAccountByPuuid(p.puuid);
                  if (acc?.gameName) {
                    p.displayName = acc.gameName;
                    p.tagLine = acc.tagLine || '';
                  }
                }
              })
            );

            // Emit immediately with real Riot IDs so all 10 cards appear cleanly right away
            emit();

            let hasPuuids = 0;
            for (const p of allPlayers) {
              if (!p.puuid) continue;
              hasPuuids += 1;
              const scouted = await this.scoutPlayer(p.puuid, p.summonerId, p.championId, isAram);
              Object.assign(p, scouted);
              emit();
            }

            if (hasPuuids > 0) {
              this.inGameScouted = true;
              return;
            }
          }
        } catch {
          // Fall through to Layer 2 (SPECTATOR-V5)
        }
      }

      // Layer 2: Riot Spectator V5 fallback (with retries if game just started)
      if (this.riotApi.isConfigured() && this.status.puuid) {
        await this.scoutLiveSpectatorGameInternal(this.status.puuid, 0);
      }
    } finally {
      this.spectatorInFlight = false;
    }
  }

  private async scoutPlayer(
    puuid: string,
    summonerId: number,
    pickedChampId: number,
    isAram: boolean
  ): Promise<Partial<LobbyPlayer>> {
    const cacheKey = `${puuid}:${pickedChampId}`;
    const cached = this.scoutCache.get(cacheKey);
    if (cached) return cached;

    const result: Partial<LobbyPlayer> = {
      tier: 'UNRANKED',
      division: '',
      lp: 0,
      wins: 0,
      losses: 0,
      winRate: 0,
      playstyleTags: [],
    };

    try {
      if (puuid) {
        const ranked = await this.request<any>('GET', `/lol-ranked/v1/ranked-stats/${puuid}`);
        const solo =
          ranked?.queueMap?.RANKED_SOLO_5x5 ||
          ranked?.queues?.find((q: any) => q.queueType === 'RANKED_SOLO_5x5');
        if (solo && solo.tier && solo.tier !== 'NA' && solo.tier !== 'NONE') {
          const rawTier = String(solo.tier).toUpperCase();
          const rawDiv = String(solo.division || '').toUpperCase();
          result.tier = rawTier;
          result.division =
            rawTier === 'MASTER' || rawTier === 'GRANDMASTER' || rawTier === 'CHALLENGER' || rawDiv === 'NA' || rawDiv === 'NONE'
              ? ''
              : rawDiv;
          result.lp = Number(solo.leaguePoints ?? 0);
          result.wins = Number(solo.wins ?? 0);
          result.losses = Number(solo.losses ?? 0);
          const total = result.wins + result.losses;
          result.winRate = total > 0 ? Number(((result.wins / total) * 100).toFixed(1)) : 0;
        }
      }
    } catch {
      // Non-fatal
    }

    // Match history via official LCU endpoint (only allowed when LCU exposes puuid in Normal/ARAM/Flex)
    try {
      if (puuid) {
        const mh = await this.request<any>(
          'GET',
          `/lol-match-history/v1/products/lol/${puuid}/matches?begIndex=0&endIndex=19`
        );
        const games: any[] = Array.isArray(mh?.games?.games) ? mh.games.games : [];
        const records: SimpleMatchRecord[] = games
          .map((g): SimpleMatchRecord | null => {
            const ident = (g.participantIdentities || []).find(
              (pi: any) => pi?.player?.puuid === puuid || pi?.player?.summonerId === summonerId
            );
            const partId = ident?.participantId;
            const part = (g.participants || []).find((p: any) => p.participantId === partId) || g.participants?.[0];
            if (!part) return null;
            const stats = part.stats || {};
            return {
              championId: Number(part.championId ?? 0),
              win: Boolean(stats.win),
              kills: Number(stats.kills ?? 0),
              deaths: Number(stats.deaths ?? 0),
              assists: Number(stats.assists ?? 0),
              cs: Number(stats.totalMinionsKilled ?? 0) + Number(stats.neutralMinionsKilled ?? 0),
              visionScore: Number(stats.visionScore ?? 0),
              durationSec: Number(g.gameDuration ?? 0),
              firstBloodKill: Boolean(stats.firstBloodKill),
              queueId: isAram ? 450 : Number(g.queueId ?? 0),
            };
          })
          .filter((r): r is SimpleMatchRecord => r !== null);

        if (records.length > 0) {
          const analysis = analyzePlaystyle(records, pickedChampId);
          result.recentGamesCount = analysis.recentGamesCount;
          result.avgKills = analysis.avgKills;
          result.avgDeaths = analysis.avgDeaths;
          result.avgAssists = analysis.avgAssists;
          result.avgCsPerMin = analysis.avgCsPerMin;
          result.avgVisionPerMin = analysis.avgVisionPerMin;
          result.playstyleTags = analysis.tags;
          if (result.wins === 0 && result.losses === 0) {
            result.winRate = Number(analysis.winRate.toFixed(1));
          }
        }
      }
    } catch {
      // LCU match history unavailable
    }

    // Enrich via official Riot Developer API if LCU lacked rank or match history
    if (
      this.riotApi.isConfigured() &&
      puuid &&
      (result.tier === 'UNRANKED' || !result.recentGamesCount || !result.summonerLevel)
    ) {
      try {
        const apiScout = await this.riotApi.scoutPlayer(puuid, pickedChampId, 7);
        if (!result.summonerLevel && apiScout.summonerLevel) {
          result.summonerLevel = apiScout.summonerLevel;
        }
        if (result.tier === 'UNRANKED' && apiScout.tier && apiScout.tier !== 'UNRANKED') {
          result.tier = apiScout.tier;
          result.division = apiScout.division;
          result.lp = apiScout.lp;
          result.wins = apiScout.wins;
          result.losses = apiScout.losses;
          result.winRate = apiScout.winRate;
        }
        if (!result.recentGamesCount && apiScout.recentGamesCount) {
          result.recentGamesCount = apiScout.recentGamesCount;
          result.avgKills = apiScout.avgKills;
          result.avgDeaths = apiScout.avgDeaths;
          result.avgAssists = apiScout.avgAssists;
          result.avgCsPerMin = apiScout.avgCsPerMin;
          result.avgVisionPerMin = apiScout.avgVisionPerMin;
          result.playstyleTags = apiScout.playstyleTags;
        } else if (apiScout.playstyleTags?.some((t) => t.id === 'mastery-main')) {
          const masteryTag = apiScout.playstyleTags.find((t) => t.id === 'mastery-main');
          if (masteryTag) {
            result.playstyleTags = [masteryTag, ...(result.playstyleTags || [])];
          }
        }
      } catch {
        // Non-fatal
      }
    }

    this.scoutCache.set(cacheKey, result);
    return result;
  }

  private async scoutLiveSpectatorGameInternal(localPuuid: string, attempt = 0): Promise<void> {
    const game = await this.riotApi.getActiveSpectatorGame(localPuuid);
    if (!game || !Array.isArray(game.participants) || game.participants.length === 0) {
      if (attempt < 2) {
        const delayMs = attempt === 0 ? 5000 : 12000;
        setTimeout(() => {
          if (this.status.phase === 'InProgress' && !this.inGameScouted && !this.spectatorInFlight) {
            this.spectatorInFlight = true;
            void this.scoutLiveSpectatorGameInternal(localPuuid, attempt + 1).finally(() => {
              this.spectatorInFlight = false;
            });
          }
        }, delayMs);
      }
      return;
    }

    const localEntry = game.participants.find((p) => p.puuid === localPuuid);
    const localTeamId = localEntry?.teamId ?? 100;
    const isAram = game.gameQueueConfigId === 450;

    const mapParticipant = (p: any, team: 'blue' | 'red', idx: number): LobbyPlayer => {
      const rawRiotId = String(p.riotId || p.summonerName || '');
      const [gameName, tagLine] = rawRiotId.includes('#')
        ? rawRiotId.split('#')
        : [rawRiotId || `Gracz ${idx + 1}`, ''];
      return {
        cellId: idx,
        team,
        summonerId: 0,
        puuid: String(p.puuid || ''),
        displayName: gameName,
        tagLine: tagLine || '',
        championId: Number(p.championId ?? 0),
        assignedPosition: isAram ? 'aram' : '',
        spell1Id: Number(p.spell1Id ?? 4),
        spell2Id: Number(p.spell2Id ?? 14),
        isLocalPlayer: p.puuid === localPuuid,
        isHiddenRanked: false,
        summonerLevel: 0,
        tier: 'UNRANKED',
        division: '',
        lp: 0,
        wins: 0,
        losses: 0,
        winRate: 0,
        recentGamesCount: 0,
        avgKills: 0,
        avgDeaths: 0,
        avgAssists: 0,
        avgCsPerMin: 0,
        avgVisionPerMin: 0,
        playstyleTags: [],
      };
    };

    const allyRaw = game.participants.filter((p) => p.teamId === localTeamId);
    const enemyRaw = game.participants.filter((p) => p.teamId !== localTeamId);
    const allies = allyRaw.map((p, i) => mapParticipant(p, 'blue', i));
    const enemies = enemyRaw.map((p, i) => mapParticipant(p, 'red', allyRaw.length + i));

    const emit = () => {
      for (const p of [...allies, ...enemies]) {
        if (!p.assignedPosition && this.liveRoleHints.has(p.championId)) {
          p.assignedPosition = this.liveRoleHints.get(p.championId)!;
        }
      }
      this.callbacks.onLobbyChange({
        queueId: game.gameQueueConfigId,
        queueName: QUEUE_NAMES[game.gameQueueConfigId] || game.gameMode || 'Mecz na żywo',
        isRankedRestricted: false,
        phase: 'InProgress',
        myChampionId: Number(localEntry?.championId ?? 0),
        myRole: isAram ? 'aram' : 'mid',
        allies: sortTeamByLane(allies),
        enemies: sortTeamByLane(enemies),
        bansBlue: [],
        bansRed: [],
        source: 'lcu',
      });
    };

    emit();

    for (const player of [...allies, ...enemies]) {
      if (!player.puuid) continue;
      const scouted = await this.riotApi.scoutPlayer(player.puuid, player.championId, 5);
      Object.assign(player, scouted);
      emit();
    }

    this.inGameScouted = true;
  }

  private async handleChampSelectSession(session: any): Promise<void> {
    const myCellId = Number(session?.localPlayerCellId ?? -1);
    const isAram = this.currentQueueId === 450;
    const isRankedSolo = this.currentQueueId === 420;
    const rawAllies: any[] = Array.isArray(session?.myTeam) ? session.myTeam : [];
    const rawEnemies: any[] = Array.isArray(session?.theirTeam) ? session.theirTeam : [];

    // Respect Riot policy: never unmask hidden Solo/Duo ranked players
    const anyHidden = rawAllies.some(
      (p) => !p.summonerId || Number(p.summonerId) === 0 || p.nameVisibilityType === 'HIDDEN'
    );
    const isRankedRestricted = isRankedSolo || anyHidden;

    const myEntry = rawAllies.find((p) => Number(p.cellId) === myCellId);
    const myChampionId = Number(myEntry?.championId || myEntry?.championPickIntent || 0);
    const myRole: RoleKey = mapPosition(myEntry?.assignedPosition, isAram) || (isAram ? 'aram' : 'mid');

    const mapMember = async (entry: any, team: 'blue' | 'red'): Promise<LobbyPlayer> => {
      const cellId = Number(entry?.cellId ?? 0);
      const summonerId = Number(entry?.summonerId ?? 0);
      const puuid = String(entry?.puuid || '');
      const champId = Number(entry?.championId || entry?.championPickIntent || 0);
      const isLocal = cellId === myCellId;
      const isHidden =
        !isLocal &&
        (isRankedSolo || summonerId === 0 || entry?.nameVisibilityType === 'HIDDEN');

      const base: LobbyPlayer = {
        cellId,
        team,
        summonerId: isHidden ? 0 : summonerId,
        puuid: isHidden ? '' : puuid,
        displayName: isHidden
          ? team === 'blue'
            ? `Sojusznik ${cellId + 1}`
            : `Przeciwnik ${cellId + 1}`
          : String(entry?.gameName || entry?.displayName || `Gracz ${cellId + 1}`),
        tagLine: isHidden ? '' : String(entry?.tagLine || ''),
        championId: champId,
        assignedPosition: mapPosition(entry?.assignedPosition, isAram),
        spell1Id: Number(entry?.spell1Id ?? 4),
        spell2Id: Number(entry?.spell2Id ?? 14),
        isLocalPlayer: isLocal,
        isHiddenRanked: isHidden,
        summonerLevel: 0,
        tier: isHidden ? 'HIDDEN' : 'UNRANKED',
        division: '',
        lp: 0,
        wins: 0,
        losses: 0,
        winRate: 0,
        recentGamesCount: 0,
        avgKills: 0,
        avgDeaths: 0,
        avgAssists: 0,
        avgCsPerMin: 0,
        avgVisionPerMin: 0,
        playstyleTags: [],
      };

      if (!isHidden && puuid) {
        try {
          const s = await this.request<any>('GET', `/lol-summoner/v2/summoners/puuid/${puuid}`);
          if (s?.summonerLevel) base.summonerLevel = Number(s.summonerLevel);
        } catch {
          // Non-fatal
        }
        const scouted = await this.scoutPlayer(puuid, summonerId, champId, isAram);
        Object.assign(base, scouted);
      }

      return base;
    };

    const [allies, enemies] = await Promise.all([
      Promise.all(rawAllies.map((e) => mapMember(e, 'blue'))),
      Promise.all(rawEnemies.map((e) => mapMember(e, 'red'))),
    ]);

    const bansBlue: number[] = Array.isArray(session?.bans?.myTeamBans)
      ? session.bans.myTeamBans.map(Number).filter((n: number) => n > 0)
      : [];
    const bansRed: number[] = Array.isArray(session?.bans?.theirTeamBans)
      ? session.bans.theirTeamBans.map(Number).filter((n: number) => n > 0)
      : [];

    const lobby: LobbyState = {
      queueId: this.currentQueueId,
      queueName: QUEUE_NAMES[this.currentQueueId] || (isAram ? 'ARAM' : 'Wybór bohaterów'),
      isRankedRestricted,
      phase: 'ChampSelect',
      myChampionId,
      myRole,
      allies: sortTeamByLane(allies),
      enemies: sortTeamByLane(enemies),
      bansBlue,
      bansRed,
      source: 'lcu',
    };

    this.callbacks.onLobbyChange(lobby);

    if (myChampionId > 0) {
      const hoverSig = `${myChampionId}:${myRole}`;
      if (hoverSig !== this.lastHoveredSignature) {
        this.lastHoveredSignature = hoverSig;
        this.callbacks.onMyChampionHovered?.(myChampionId, myRole);
      }
    } else if (this.lastHoveredSignature !== '') {
      this.lastHoveredSignature = '';
      this.callbacks.onMyChampionHovered?.(0, myRole);
    }

    const lockedChamp = Number(myEntry?.championId || 0);
    if (lockedChamp > 0) {
      const sig = `${lockedChamp}:${myRole}`;
      if (sig !== this.lastChampSelectSignature) {
        this.lastChampSelectSignature = sig;
        this.callbacks.onMyChampionSelected(lockedChamp, myRole);
      }
    }
  }

  private handleEndOfGameBlock(eog: any): void {
    const gameId = String(eog?.gameId || '');
    if (!gameId || gameId === this.lastEogGameId) return;
    this.lastEogGameId = gameId;

    const teams: any[] = Array.isArray(eog?.teams) ? eog.teams : [];
    const players: AfterGamePlayer[] = [];
    let blueKills = 0;
    let redKills = 0;
    let localChampionId = 0;
    let localTeam: 'blue' | 'red' = 'blue';
    let win = false;

    for (const t of teams) {
      const team: 'blue' | 'red' = Number(t.teamId) === 100 ? 'blue' : 'red';
      const isWinTeam = Boolean(t.isWinningTeam);
      for (const p of Array.isArray(t.players) ? t.players : []) {
        const s = p.stats || {};
        const kills = Number(s.CHAMPIONS_KILLED ?? 0);
        if (team === 'blue') blueKills += kills;
        else redKills += kills;
        const isLocal = Number(p.summonerId) === this.status.summonerId || p.puuid === this.status.puuid;
        if (isLocal) {
          localChampionId = Number(p.championId ?? 0);
          localTeam = team;
          win = isWinTeam;
        }
        players.push({
          summonerName: String(p.riotIdGameName || p.summonerName || 'Gracz'),
          championId: Number(p.championId ?? 0),
          team,
          role: mapPosition(p.selectedPosition || p.detectedTeamPosition),
          kills,
          deaths: Number(s.NUM_DEATHS ?? 0),
          assists: Number(s.ASSISTS ?? 0),
          cs: Number(s.MINIONS_KILLED ?? 0) + Number(s.NEUTRAL_MINIONS_KILLED ?? 0),
          goldEarned: Number(s.GOLD_EARNED ?? 0),
          damageDealt: Number(s.TOTAL_DAMAGE_DEALT_TO_CHAMPIONS ?? 0),
          visionScore: Number(s.VISION_SCORE ?? 0),
          items: extractEogPlayerItems(p),
          spells: [Number(p.spell1Id ?? 0), Number(p.spell2Id ?? 0)],
          keystoneId: Number(s.PERK0 ?? 0),
          subStyleId: Number(s.PERK_SUB_STYLE ?? 0),
          isLocalPlayer: isLocal,
        });
      }
    }

    const summary: AfterGameSummary = {
      id: gameId,
      timestamp: Date.now(),
      queueName: QUEUE_NAMES[Number(eog?.queueId || this.currentQueueId || 0)] || 'Mecz League of Legends',
      durationSec: Number(eog?.gameLength ?? 0),
      win,
      localChampionId,
      localTeam,
      blueKills,
      redKills,
      players,
      source: 'lcu',
    };
    this.callbacks.onAfterGame(summary);

    if (
      this.creds &&
      players.length > 0 &&
      players.every((pl) => pl.items.every((id) => id === 0))
    ) {
      void this.enrichAfterGameItemsFromMatchHistory(summary);
    }
  }

  private async enrichAfterGameItemsFromMatchHistory(summary: AfterGameSummary): Promise<void> {
    try {
      const game = await this.request<any>('GET', `/lol-match-history/v1/games/${summary.id}`);
      const participants: any[] = Array.isArray(game?.participants) ? game.participants : [];
      if (participants.length === 0) return;

      let foundAnyItem = false;
      const updatedPlayers = summary.players.map((pl) => {
        const expectedTeamId = pl.team === 'blue' ? 100 : 200;
        const part = participants.find(
          (pt) => Number(pt?.championId) === pl.championId && Number(pt?.teamId) === expectedTeamId
        );
        if (!part?.stats) return pl;
        const st = part.stats;
        const items = [
          st.item0,
          st.item1,
          st.item2,
          st.item3,
          st.item4,
          st.item5,
          st.item6,
        ].map((x) => Number(x || 0));
        const roleBound = Number(st.roleBoundItem ?? st.ROLE_BOUND_ITEM ?? 0);
        if (roleBound > 0) items[7] = roleBound;
        if (items.some((id) => id > 0)) {
          foundAnyItem = true;
          return { ...pl, items };
        }
        return pl;
      });

      if (foundAnyItem) {
        this.callbacks.onAfterGame({ ...summary, players: updatedPlayers });
      }
    } catch {
      // Non-fatal
    }
  }

  async importRunes(championName: string, build: ChampionBuild): Promise<ImportStatus> {
    if (!this.creds) {
      return {
        lastAction: 'runes',
        success: false,
        message: 'Klient League of Legends nie jest uruchomiony.',
        championName,
        timestamp: Date.now(),
      };
    }

    const pageName = `LeagueFriendly: ${championName}`;
    try {
      const pages = await this.request<any[]>('GET', '/lol-perks/v1/pages');
      const editable = (Array.isArray(pages) ? pages : []).filter((p) => p.isEditable);
      const existingLf = editable.find((p) => String(p.name || '').startsWith('LeagueFriendly:'));
      if (existingLf?.id) {
        await this.request('DELETE', `/lol-perks/v1/pages/${existingLf.id}`);
      } else if (editable.length >= 2) {
        // Delete oldest editable page if user has full rune slots
        const maxPages = await this.request<number>('GET', '/lol-perks/v1/inventory').catch(() => 2);
        if (editable.length >= Number(maxPages || 2)) {
          await this.request('DELETE', `/lol-perks/v1/pages/${editable[editable.length - 1].id}`);
        }
      }

      await this.request('POST', '/lol-perks/v1/pages', {
        name: pageName,
        primaryStyleId: build.primaryStyleId,
        subStyleId: build.subStyleId,
        selectedPerkIds: build.selectedPerkIds,
        current: true,
      });

      return {
        lastAction: 'runes',
        success: true,
        message: `Zaimportowano runy: ${pageName}`,
        championName,
        timestamp: Date.now(),
      };
    } catch (err: any) {
      return {
        lastAction: 'runes',
        success: false,
        message: `Nie udało się wysłać run: ${err?.message || 'błąd LCU'}`,
        championName,
        timestamp: Date.now(),
      };
    }
  }

  async importSummonerSpells(
    championName: string,
    spellIds: number[],
    flashSlot: 'D' | 'F'
  ): Promise<ImportStatus> {
    if (!this.creds) {
      return {
        lastAction: 'spells',
        success: false,
        message: 'Klient League of Legends nie jest uruchomiony.',
        championName,
        timestamp: Date.now(),
      };
    }

    let s1 = Number(spellIds[0] ?? 4);
    let s2 = Number(spellIds[1] ?? 14);
    if (s1 === 4 || s2 === 4) {
      const other = s1 === 4 ? s2 : s1;
      if (flashSlot === 'D') {
        s1 = 4;
        s2 = other;
      } else {
        s1 = other;
        s2 = 4;
      }
    }

    try {
      await this.request('PATCH', '/lol-champ-select/v1/session/my-selection', {
        spell1Id: s1,
        spell2Id: s2,
      });
      return {
        lastAction: 'spells',
        success: true,
        message: `Ustawiono czary przywoływacza dla ${championName} (Flash na ${flashSlot}).`,
        championName,
        timestamp: Date.now(),
      };
    } catch (err: any) {
      return {
        lastAction: 'spells',
        success: false,
        message: `Czary można ustawić tylko w ekranie wyboru bohaterów (${err?.message || 'brak sesji'}).`,
        championName,
        timestamp: Date.now(),
      };
    }
  }

  async importItemSet(
    championId: number,
    championName: string,
    build: ChampionBuild
  ): Promise<ImportStatus> {
    if (!this.creds || !this.status.summonerId) {
      return {
        lastAction: 'items',
        success: false,
        message: 'Klient League of Legends nie jest uruchomiony.',
        championName,
        timestamp: Date.now(),
      };
    }

    const title = `LeagueFriendly: ${championName}`;
    try {
      const container = await this.request<any>(
        'GET',
        `/lol-item-sets/v1/item-sets/${this.status.summonerId}/sets`
      );
      const existingSets: any[] = Array.isArray(container?.itemSets) ? container.itemSets : [];
      const filtered = existingSets.filter((s) => s.uid !== 'leaguefriendly-build');

      const dedupeItems = (ids: number[]) => {
        const counts = new Map<number, number>();
        for (const id of ids) {
          if (id > 0) counts.set(id, (counts.get(id) ?? 0) + 1);
        }
        return Array.from(counts.entries()).map(([id, count]) => ({ id: String(id), count }));
      };

      const situationalIds = Array.from(
        new Set([
          ...build.fourthItemOptions.map((o) => o.id),
          ...build.fifthItemOptions.map((o) => o.id),
          ...build.sixthItemOptions.map((o) => o.id),
        ])
      ).filter((id) => !build.coreItems.includes(id));

      const newSet = {
        title,
        uid: 'leaguefriendly-build',
        type: 'custom',
        map: 'any',
        mode: 'any',
        sortrank: 0,
        startedFrom: 'blank',
        associatedChampions: [championId],
        associatedMaps: [11, 12],
        preferredItemSlots: [],
        blocks: [
          {
            type: 'Przedmioty startowe',
            items: dedupeItems(build.startingItems),
          },
          {
            type: `Core Build (${build.source === 'u.gg' ? 'u.gg LIVE' : 'LeagueFriendly'})`,
            items: dedupeItems(build.coreItems),
          },
          {
            type: 'Sytuacyjne (4. / 5. / 6. item)',
            items: dedupeItems(situationalIds.slice(0, 10)),
          },
        ].filter((b) => b.items.length > 0),
      };

      await this.request('PUT', `/lol-item-sets/v1/item-sets/${this.status.summonerId}/sets`, {
        ...container,
        itemSets: [newSet, ...filtered],
      });

      return {
        lastAction: 'items',
        success: true,
        message: `Zaimportowano zestaw przedmiotów do sklepu: ${title}`,
        championName,
        timestamp: Date.now(),
      };
    } catch (err: any) {
      return {
        lastAction: 'items',
        success: false,
        message: `Nie udało się zapisać item setu: ${err?.message || 'błąd LCU'}`,
        championName,
        timestamp: Date.now(),
      };
    }
  }
}
