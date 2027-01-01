export type GameflowPhase =
  | 'None'
  | 'Lobby'
  | 'Matchmaking'
  | 'ReadyCheck'
  | 'ChampSelect'
  | 'GameStart'
  | 'InProgress'
  | 'WaitingForStats'
  | 'PreEndOfGame'
  | 'EndOfGame'
  | 'Reconnect';

export type RoleKey = 'top' | 'jungle' | 'mid' | 'adc' | 'support' | 'aram';

export interface AppSettings {
  showDesktopApp: boolean;
  overlayEnabled: boolean;
  overlayHotkey: string;
  overlayWidth: number;
  overlayHeight: number;
  enableTabGoldOverlay: boolean;
  tabOverlayOffsetY: number;
  tabOverlayScale: number;
  tabOverlayRowGap: number;
  autoImportRunes: boolean;
  autoImportSpells: boolean;
  autoImportItemSet: boolean;
  flashSlot: 'D' | 'F';
  riotApiKey: string;
  riotRegion: string;
  language: 'pl_PL' | 'en_US';
  demoMode: boolean;
}

export const DEFAULT_SETTINGS: AppSettings = {
  showDesktopApp: true,
  overlayEnabled: true,
  overlayHotkey: 'CommandOrControl+Z',
  overlayWidth: 1080,
  overlayHeight: 820,
  enableTabGoldOverlay: true,
  tabOverlayOffsetY: 0,
  tabOverlayScale: 1,
  tabOverlayRowGap: 7.1,
  autoImportRunes: true,
  autoImportSpells: true,
  autoImportItemSet: true,
  flashSlot: 'F',
  riotApiKey: '',
  riotRegion: 'EUN1',
  language: 'pl_PL',
  demoMode: false,
};

export interface ChampionStatic {
  id: number;
  key: string;
  name: string;
  title: string;
  iconUrl: string;
  tags: string[];
  moveSpeed?: number;
}

export interface ItemStatic {
  id: number;
  name: string;
  plaintext: string;
  goldTotal: number;
  goldSell: number;
  iconUrl: string;
  purchasable: boolean;
  flatMoveSpeed?: number;
  percentMoveSpeed?: number;
}

export interface SpellStatic {
  id: number;
  key: string;
  name: string;
  iconUrl: string;
}

export interface RuneStatic {
  id: number;
  key: string;
  name: string;
  shortDesc: string;
  iconUrl: string;
}

export interface RuneSlotStatic {
  runes: RuneStatic[];
}

export interface RuneTreeStatic {
  id: number;
  key: string;
  name: string;
  iconUrl: string;
  slots: RuneSlotStatic[];
}

export interface StatShardStatic {
  id: number;
  name: string;
  iconUrl: string;
  row: 0 | 1 | 2;
}

export interface StaticGameData {
  version: string;
  language: 'pl_PL' | 'en_US';
  champions: Record<number, ChampionStatic>;
  items: Record<number, ItemStatic>;
  spells: Record<number, SpellStatic>;
  runeTrees: RuneTreeStatic[];
  statShards: Record<number, StatShardStatic>;
}

export interface PlaystyleTag {
  id: string;
  label: string;
  detail: string;
  tone: 'positive' | 'negative' | 'neutral';
}

export interface LobbyPlayer {
  cellId: number;
  team: 'blue' | 'red';
  summonerId: number;
  puuid: string;
  displayName: string;
  tagLine: string;
  championId: number;
  assignedPosition: RoleKey | '';
  spell1Id: number;
  spell2Id: number;
  isLocalPlayer: boolean;
  isHiddenRanked: boolean;
  summonerLevel: number;
  tier: string;
  division: string;
  lp: number;
  wins: number;
  losses: number;
  winRate: number;
  recentGamesCount: number;
  avgKills: number;
  avgDeaths: number;
  avgAssists: number;
  avgCsPerMin: number;
  avgVisionPerMin: number;
  playstyleTags: PlaystyleTag[];
}

export interface LobbyState {
  queueId: number;
  queueName: string;
  isRankedRestricted: boolean;
  phase: GameflowPhase;
  myChampionId: number;
  myRole: RoleKey;
  allies: LobbyPlayer[];
  enemies: LobbyPlayer[];
  bansBlue: number[];
  bansRed: number[];
  source: 'lcu' | 'demo' | 'none';
}

export interface BuildItemOption {
  id: number;
  winRate: number;
  matches: number;
}

export interface BuildCounter {
  championId: number;
  winRate: number;
  matches: number;
}

export interface DraftRecommendation {
  championId: number;
  role: RoleKey;
  winRate: number;
  matches: number;
}

export interface DraftRecommendationsRequest {
  myRole: RoleKey;
  enemyChampIds: number[];
  allyChampIds: number[];
  excludedChampIds: number[];
  preferredEnemyId?: number;
  preferredAllyId?: number;
}

export interface DraftHelperData {
  myRole: RoleKey;
  counterTargetChampId: number;
  counterTargetRole: RoleKey;
  counters: DraftRecommendation[];
  synergyAllyChampId: number;
  synergyAllyRole: RoleKey;
  synergies: DraftRecommendation[];
}

export interface ChampionBuild {
  championId: number;
  role: RoleKey;
  patch: string;
  source: 'u.gg' | 'fallback';
  tier: 'S+' | 'S' | 'A' | 'B' | 'C' | 'D';
  winRate: number;
  pickRate: number;
  banRate: number;
  matches: number;
  primaryStyleId: number;
  subStyleId: number;
  selectedPerkIds: number[]; // Normalized 9-element LCU array
  statShardIds: number[];
  spells: number[];
  startingItems: number[];
  coreItems: number[];
  fourthItemOptions: BuildItemOption[];
  fifthItemOptions: BuildItemOption[];
  sixthItemOptions: BuildItemOption[];
  seventhItemOptions?: BuildItemOption[];
  skillOrder: string[]; // Length 18
  skillMaxOrder: string; // e.g. 'QWE'
  counters: BuildCounter[];
  updatedAt: number;
}

export interface MetaTierEntry {
  championId: number;
  role: RoleKey;
  tier: 'S+' | 'S' | 'A' | 'B' | 'C' | 'D';
  rank: number;
  winRate: number;
  pickRate: number;
  banRate: number;
  matches: number;
  source: 'u.gg' | 'fallback';
}

export interface LiveGoldPlayerItem {
  id: number;
  count: number;
  goldTotal: number;
}

export interface LiveGoldPlayer {
  riotId: string;
  summonerName: string;
  championName: string;
  championId: number;
  team: 'ORDER' | 'CHAOS';
  position: string;
  role: RoleKey | '';
  level: number;
  kills: number;
  deaths: number;
  assists: number;
  creepScore: number;
  itemGold: number;
  items: LiveGoldPlayerItem[];
  isDead: boolean;
  isLocalPlayer: boolean;
}

export interface LiveGoldLaneDiff {
  slot: number;
  label: string;
  blue: LiveGoldPlayer | null;
  red: LiveGoldPlayer | null;
  diff: number; // blue - red
}

export interface LiveGameGoldState {
  isActive: boolean;
  gameTime: number;
  gameMode: string;
  blueTotalGold: number;
  redTotalGold: number;
  totalDiff: number; // ORDER (blue) - CHAOS (red)
  localPlayerTeam: 'ORDER' | 'CHAOS';
  lanes: LiveGoldLaneDiff[];
  activePlayerChampionId: number;
  activePlayerRole: RoleKey | '';
  activePlayerLevel: number;
  activePlayerAbilities: { Q: number; W: number; E: number; R: number };
  activePlayerSpentSkillPoints: number;
  activePlayerHasHiddenQuestTier2Boots?: boolean;
  source: 'liveclient' | 'demo' | 'none';
}

export interface TabOverlayState {
  visible: boolean;
  preview: boolean;
  rect: { x: number; y: number; width: number; height: number } | null;
}

export interface AfterGamePlayer {
  summonerName: string;
  championId: number;
  team: 'blue' | 'red';
  role: RoleKey | '';
  kills: number;
  deaths: number;
  assists: number;
  cs: number;
  goldEarned: number;
  damageDealt: number;
  visionScore: number;
  items: number[];
  spells: number[];
  keystoneId: number;
  subStyleId: number;
  isLocalPlayer: boolean;
}

export interface AfterGameSummary {
  id: string;
  timestamp: number;
  queueName: string;
  durationSec: number;
  win: boolean;
  localChampionId: number;
  localTeam: 'blue' | 'red';
  blueKills: number;
  redKills: number;
  players: AfterGamePlayer[];
  source: 'lcu' | 'demo';
}

export interface ImportStatus {
  lastAction: 'runes' | 'spells' | 'items' | 'auto' | null;
  success: boolean;
  message: string;
  championName?: string;
  timestamp: number;
}

export interface LcuStatus {
  connected: boolean;
  phase: GameflowPhase;
  summonerName: string;
  summonerId: number;
  puuid: string;
  inGameLiveApi: boolean;
}

export interface AppSnapshot {
  appVersion: string;
  settings: AppSettings;
  lcu: LcuStatus;
  staticDataReady: boolean;
  staticVersion: string;
  lobby: LobbyState;
  activeBuild: ChampionBuild | null;
  myMatchBuild: ChampionBuild | null;
  liveGold: LiveGameGoldState;
  tabOverlay: TabOverlayState;
  afterGameHistory: AfterGameSummary[];
  importStatus: ImportStatus | null;
  overlayVisible: boolean;
}

export interface LeagueFriendlyBridge {
  getSnapshot: () => Promise<AppSnapshot>;
  getStaticData: () => Promise<StaticGameData>;
  updateSettings: (partial: Partial<AppSettings>) => Promise<AppSettings>;
  toggleDemoMode: (enabled: boolean) => Promise<void>;
  toggleOverlay: (visible?: boolean) => Promise<void>;
  resizeOverlay: (width: number, height: number) => Promise<void>;
  previewTabOverlay: (durationMs?: number) => Promise<void>;
  getChampionBuild: (championId: number, role: RoleKey, forceRefresh?: boolean) => Promise<ChampionBuild>;
  clearActiveBuild: () => Promise<void>;
  getMetaTierList: (role: RoleKey, forceRefresh?: boolean) => Promise<MetaTierEntry[]>;
  getDraftRecommendations: (req: DraftRecommendationsRequest) => Promise<DraftHelperData>;
  importRunes: (championId: number, role: RoleKey) => Promise<ImportStatus>;
  importSpells: (championId: number, role: RoleKey) => Promise<ImportStatus>;
  importItemSet: (championId: number, role: RoleKey) => Promise<ImportStatus>;
  importAll: (championId: number, role: RoleKey) => Promise<ImportStatus>;
  refreshMetaCache: () => Promise<{ cleared: boolean }>;
  testRiotApiKey: () => Promise<{ ok: boolean; message: string }>;
  swapLobbyPlayers: (team: 'blue' | 'red', idxA: number, idxB: number) => Promise<void>;
  resetLaneOrder: () => Promise<void>;
  windowAction: (action: 'minimize' | 'maximize' | 'hide' | 'quit') => void;
  onSnapshot: (callback: (snapshot: AppSnapshot) => void) => () => void;
}

export function isFlashSlotLocked(
  phase: GameflowPhase | string,
  liveGoldActive: boolean
): boolean {
  return (
    phase === 'GameStart' ||
    phase === 'InProgress' ||
    phase === 'Reconnect' ||
    liveGoldActive
  );
}
