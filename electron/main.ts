import {
  app,
  BrowserWindow,
  globalShortcut,
  ipcMain,
  Menu,
  nativeImage,
  screen,
  Tray,
} from 'electron';
import path from 'path';
import {
  AppSettings,
  AppSnapshot,
  ChampionBuild,
  DraftRecommendationsRequest,
  ImportStatus,
  isFlashSlotLocked,
  LiveGameGoldState,
  LobbyState,
  RoleKey,
  TabOverlayState,
} from '../src/shared/types';
import { SettingsStore } from './services/settingsStore';
import { DataDragonService } from './services/dataDragon';
import { UGGMetaProvider } from './services/metaProvider';
import { RiotApiService } from './services/riotApi';
import { emptyLobbyState, LcuClientService } from './services/lcuClient';
import { emptyLiveGoldState, LiveClientApiPoller, TIER2_OR_3_BOOT_IDS } from './services/liveClientApi';

function extractRecommendedBootId(build: ChampionBuild | null): number {
  if (!build) return 0;
  const candidates = [
    ...build.coreItems,
    ...(build.fourthItemOptions || []).map((o) => o.id),
  ];
  return candidates.find((id) => TIER2_OR_3_BOOT_IDS.has(id)) ?? 0;
}
import { TabTracker } from './services/tabTracker';
import { buildDemoAfterGame, buildDemoLiveGold, buildDemoLobby } from './services/demoData';
import { getTranslations } from '../src/shared/i18n';

const DEV_SERVER_URL = process.env.VITE_DEV_SERVER_URL;

function getAppIcon(): Electron.NativeImage {
  const iconPath = path.join(__dirname, '../../build/icon.png');
  const fromFile = nativeImage.createFromPath(iconPath);
  if (!fromFile.isEmpty()) {
    return fromFile;
  }
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
      <rect width="64" height="64" rx="14" fill="#0B0E14"/>
      <rect x="3" y="3" width="58" height="58" rx="11" fill="none" stroke="#C8AA6E" stroke-width="3"/>
      <text x="50%" y="54%" dominant-baseline="middle" text-anchor="middle" fill="#0AC8B9" font-family="Segoe UI, Arial, sans-serif" font-weight="800" font-size="28">LF</text>
    </svg>`;
  const encoded = Buffer.from(svg).toString('base64');
  return nativeImage.createFromDataURL(`data:image/svg+xml;base64,${encoded}`);
}

function createTrayIcon(): Electron.NativeImage {
  return getAppIcon().resize({ width: 16, height: 16 });
}

let isQuitting = false;
let mainWindow: BrowserWindow | null = null;
let overlayWindow: BrowserWindow | null = null;
let tabGoldWindow: BrowserWindow | null = null;
let tray: Tray | null = null;

let settingsStore: SettingsStore;
let ddragon: DataDragonService;
let metaProvider: UGGMetaProvider;
let riotApi: RiotApiService;
let lcuClient: LcuClientService;
let livePoller: LiveClientApiPoller;
let tabTracker: TabTracker;

let lobbyState: LobbyState = emptyLobbyState();
let liveGoldState: LiveGameGoldState = emptyLiveGoldState();
let activeBuild: ChampionBuild | null = null;
let myMatchBuild: ChampionBuild | null = null;
let importStatus: ImportStatus | null = null;
let tabOverlayState: TabOverlayState = { visible: false, preview: false, rect: null };
let previewTimer: NodeJS.Timeout | null = null;
let registeredHotkey = '';
let lastOverlayToggleAt = 0;
let resizeSaveTimer: NodeJS.Timeout | null = null;
let snapshotThrottle: NodeJS.Timeout | null = null;
let manualBlueOrder: number[] | null = null;
let manualRedOrder: number[] | null = null;
let autoLoadedLiveChampKey = '';

function applyOrder<T>(items: T[], order: number[] | null): T[] {
  if (!order || order.length !== items.length) return items;
  return order.map((idx) => items[idx]).filter((x): x is T => x !== undefined);
}

function applyManualLaneOrderToLobby(lobby: LobbyState): LobbyState {
  return {
    ...lobby,
    allies: applyOrder(lobby.allies, manualBlueOrder),
    enemies: applyOrder(lobby.enemies, manualRedOrder),
  };
}

function applyManualLaneOrderToLiveGold(gold: LiveGameGoldState): LiveGameGoldState {
  if (!gold.isActive || (!manualBlueOrder && !manualRedOrder)) return gold;
  const isChaos = gold.localPlayerTeam === 'CHAOS';
  const orderPerm = isChaos ? manualRedOrder : manualBlueOrder;
  const chaosPerm = isChaos ? manualBlueOrder : manualRedOrder;
  const blues = applyOrder(gold.lanes.map((l) => l.blue), orderPerm);
  const reds = applyOrder(gold.lanes.map((l) => l.red), chaosPerm);
  return {
    ...gold,
    lanes: gold.lanes.map((lane, i) => {
      const b = blues[i] ?? null;
      const r = reds[i] ?? null;
      return {
        ...lane,
        blue: b,
        red: r,
        diff: (b?.itemGold ?? 0) - (r?.itemGold ?? 0),
      };
    }),
  };
}

function getWindowUrl(windowName: 'main' | 'overlay' | 'tab-gold'): string {
  if (DEV_SERVER_URL) {
    return `${DEV_SERVER_URL}/?window=${windowName}`;
  }
  const indexPath = path.join(__dirname, '../../dist/index.html');
  return `file:///${indexPath.replace(/\\/g, '/')}?window=${windowName}`;
}

function buildSnapshot(): AppSnapshot {
  const settings = settingsStore.getSettings();
  const staticData = ddragon.getCached();
  const demo = settings.demoMode;
  const demoHistory = demo ? buildDemoAfterGame() : [];
  const realHistory = settingsStore.getHistory();

  return {
    appVersion: app.getVersion(),
    settings,
    lcu: lcuClient.getStatus(),
    staticDataReady: Boolean(staticData),
    staticVersion: staticData?.version || '16.24.1',
    lobby: applyManualLaneOrderToLobby(demo ? buildDemoLobby() : lobbyState),
    activeBuild,
    myMatchBuild,
    liveGold: applyManualLaneOrderToLiveGold(demo ? buildDemoLiveGold(ddragon) : liveGoldState),
    tabOverlay: tabOverlayState,
    afterGameHistory: demo ? [...demoHistory, ...realHistory] : realHistory,
    importStatus,
    overlayVisible: Boolean(overlayWindow?.isVisible()),
  };
}

function broadcastSnapshot(): void {
  if (snapshotThrottle) return;
  snapshotThrottle = setTimeout(() => {
    snapshotThrottle = null;
    const snap = buildSnapshot();
    for (const win of [mainWindow, overlayWindow, tabGoldWindow]) {
      if (win && !win.isDestroyed()) {
        win.webContents.send('lf:snapshot', snap);
      }
    }
  }, 50);
}

function canShowInGameOverlay(): boolean {
  const settings = settingsStore.getSettings();
  return Boolean(
    settings.demoMode ||
      liveGoldState.isActive ||
      lcuClient.getStatus().phase === 'InProgress'
  );
}

function applyOverlayHotkey(): void {
  const settings = settingsStore.getSettings();
  if (registeredHotkey) {
    try {
      globalShortcut.unregister(registeredHotkey);
    } catch {
      // Ignore
    }
    registeredHotkey = '';
  }

  if (!settings.overlayEnabled || !settings.overlayHotkey) {
    tabTracker?.setHotkey('');
    return;
  }
  tabTracker?.setHotkey(settings.overlayHotkey);

  // Only register desktop-wide globalShortcut in Demo Mode so Ctrl+Z never hijacks Undo outside LoL
  if (!settings.demoMode) return;

  try {
    const ok = globalShortcut.register(settings.overlayHotkey, () => {
      toggleOverlayWindow();
    });
    if (ok) {
      registeredHotkey = settings.overlayHotkey;
    }
  } catch {
    // Invalid accelerator
  }
}

function toggleOverlayWindow(
  forceVisible?: boolean,
  targetPhysicalRect?: { x: number; y: number; width: number; height: number } | null
): void {
  if (!overlayWindow || overlayWindow.isDestroyed()) return;
  const settings = settingsStore.getSettings();
  if (!settings.overlayEnabled && forceVisible !== false) return;

  // Debounce so globalShortcut + Win32 hardware GetAsyncKeyState never double-toggle
  if (forceVisible === undefined) {
    const now = Date.now();
    if (now - lastOverlayToggleAt < 350) return;
    lastOverlayToggleAt = now;
  }

  const target = forceVisible !== undefined ? forceVisible : !overlayWindow.isVisible();
  if (target) {
    if (!canShowInGameOverlay()) {
      return;
    }
    let area = screen.getPrimaryDisplay().workArea;
    if (targetPhysicalRect) {
      const dip = screen.screenToDipRect(overlayWindow, targetPhysicalRect);
      area = screen.getDisplayMatching(dip).workArea;
    } else {
      const cursor = screen.getCursorScreenPoint();
      area = screen.getDisplayNearestPoint(cursor).workArea;
    }
    const w = Math.min(Math.max(760, settings.overlayWidth || 1080), area.width - 16);
    const h = Math.min(Math.max(520, settings.overlayHeight || 820), area.height - 16);
    overlayWindow.setBounds({
      x: Math.round(area.x + (area.width - w) / 2),
      y: Math.round(area.y + (area.height - h) / 2),
      width: Math.round(w),
      height: Math.round(h),
    });
    overlayWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    overlayWindow.setAlwaysOnTop(true, 'screen-saver', 1);
    overlayWindow.show();
    overlayWindow.moveTop();
    overlayWindow.focus();
  } else {
    overlayWindow.hide();
  }
  broadcastSnapshot();
}

function updateTabOverlayWindow(): void {
  if (!tabGoldWindow || tabGoldWindow.isDestroyed()) return;
  const settings = settingsStore.getSettings();
  const shouldShow =
    settings.enableTabGoldOverlay &&
    (tabOverlayState.preview || ((settings.demoMode || liveGoldState.isActive) && tabOverlayState.visible));

  if (shouldShow && tabOverlayState.rect) {
    const rawRect = {
      x: Math.round(tabOverlayState.rect.x),
      y: Math.round(tabOverlayState.rect.y),
      width: Math.round(tabOverlayState.rect.width),
      height: Math.round(tabOverlayState.rect.height),
    };
    const dipBounds = tabOverlayState.preview
      ? rawRect
      : screen.screenToDipRect(tabGoldWindow, rawRect);
    tabGoldWindow.setBounds(dipBounds);
    if (!tabGoldWindow.isVisible()) {
      tabGoldWindow.showInactive();
    }
  } else if (tabGoldWindow.isVisible()) {
    tabGoldWindow.hide();
  }
}

function triggerTabPreview(durationMs = 5000): void {
  if (previewTimer) clearTimeout(previewTimer);
  const bounds = screen.getPrimaryDisplay().bounds;
  tabOverlayState = { visible: true, preview: true, rect: bounds };
  updateTabOverlayWindow();
  broadcastSnapshot();
  previewTimer = setTimeout(() => {
    previewTimer = null;
    tabOverlayState = { visible: false, preview: false, rect: null };
    updateTabOverlayWindow();
    broadcastSnapshot();
  }, durationMs);
}

function createWindows(): void {
  const settings = settingsStore.getSettings();
  const icon = getAppIcon();

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 1024,
    minHeight: 680,
    frame: false,
    show: settings.showDesktopApp,
    backgroundColor: '#0B0E14',
    title: 'LeagueFriendly',
    icon,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  void mainWindow.loadURL(getWindowUrl('main'));
  mainWindow.on('close', (ev) => {
    if (!isQuitting) {
      ev.preventDefault();
      mainWindow?.hide();
    }
  });

  overlayWindow = new BrowserWindow({
    title: 'LeagueFriendly Overlay',
    width: settings.overlayWidth || 1080,
    height: settings.overlayHeight || 820,
    minWidth: 760,
    minHeight: 520,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: true,
    show: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  overlayWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  overlayWindow.setAlwaysOnTop(true, 'screen-saver', 1);
  void overlayWindow.loadURL(getWindowUrl('overlay'));
  overlayWindow.on('hide', () => broadcastSnapshot());
  overlayWindow.on('show', () => broadcastSnapshot());
  overlayWindow.on('resized', () => {
    if (resizeSaveTimer) clearTimeout(resizeSaveTimer);
    resizeSaveTimer = setTimeout(() => {
      if (!overlayWindow || overlayWindow.isDestroyed()) return;
      const [width, height] = overlayWindow.getSize();
      settingsStore.updateSettings({ overlayWidth: width, overlayHeight: height });
      broadcastSnapshot();
    }, 250);
  });

  tabGoldWindow = new BrowserWindow({
    width: 1920,
    height: 1080,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    focusable: false,
    skipTaskbar: true,
    resizable: false,
    show: false,
    hasShadow: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  tabGoldWindow.setAlwaysOnTop(true, 'screen-saver');
  tabGoldWindow.setIgnoreMouseEvents(true);
  void tabGoldWindow.loadURL(getWindowUrl('tab-gold'));
}

function rebuildTrayMenu(): void {
  if (!tray) return;
  const settings = settingsStore.getSettings();
  const t = getTranslations(settings.language);
  const hk = (settings.overlayHotkey || 'CommandOrControl+Z').replace('CommandOrControl', 'Ctrl');
  tray.setToolTip(
    settings.language === 'en_US'
      ? 'LeagueFriendly — LoL Companion'
      : 'LeagueFriendly — Asystent LoL'
  );
  const menu = Menu.buildFromTemplate([
    {
      label: t.tray.openApp,
      click: () => {
        mainWindow?.show();
        mainWindow?.focus();
      },
    },
    {
      label: t.tray.toggleOverlay(hk),
      click: () => toggleOverlayWindow(),
    },
    {
      label: t.tray.previewTab,
      click: () => triggerTabPreview(5000),
    },
    {
      label: t.tray.demoMode,
      type: 'checkbox',
      checked: settings.demoMode,
      click: (item) => {
        settingsStore.updateSettings({ demoMode: item.checked });
        applyOverlayHotkey();
        if (item.checked) {
          void fetchBuildFor(103, 'mid', false, false)
            .then((b) => {
              myMatchBuild = b;
              broadcastSnapshot();
            })
            .catch(() => {});
        } else if (!canShowInGameOverlay()) {
          activeBuild = null;
          myMatchBuild = null;
          if (overlayWindow?.isVisible()) overlayWindow.hide();
        }
        updateTabOverlayWindow();
        broadcastSnapshot();
        rebuildTrayMenu();
      },
    },
    { type: 'separator' },
    {
      label: t.tray.quit,
      click: () => {
        isQuitting = true;
        app.quit();
      },
    },
  ]);
  tray.setContextMenu(menu);
}

function createTray(): void {
  tray = new Tray(createTrayIcon());
  rebuildTrayMenu();
  tray.on('double-click', () => {
    mainWindow?.show();
    mainWindow?.focus();
  });
}

async function fetchBuildFor(
  championId: number,
  role: RoleKey,
  forceRefresh = false,
  setAsActive = true
): Promise<ChampionBuild> {
  const staticData = await ddragon.load(settingsStore.getSettings().language);
  const build = await metaProvider.getBuild(championId, role, staticData.version, staticData.runeTrees, forceRefresh);
  if (setAsActive) {
    activeBuild = build;
  }
  broadcastSnapshot();
  return build;
}

async function runAutoImport(championId: number, role: RoleKey): Promise<void> {
  const settings = settingsStore.getSettings();
  const champName = ddragon.getChampionName(championId);
  const build = await fetchBuildFor(championId, role);

  const messages: string[] = [];
  let anySuccess = false;

  const isEn = settings.language === 'en_US';
  if (settings.autoImportRunes) {
    const res = await lcuClient.importRunes(champName, build);
    if (res.success) anySuccess = true;
    messages.push(res.success ? (isEn ? 'Runes OK' : 'Runy OK') : (isEn ? 'Runes error' : 'Runy błąd'));
  }
  if (settings.autoImportSpells) {
    const res = await lcuClient.importSummonerSpells(champName, build.spells, settings.flashSlot);
    if (res.success) anySuccess = true;
    messages.push(res.success ? (isEn ? 'Spells OK' : 'Czary OK') : (isEn ? 'Spells error' : 'Czary błąd'));
  }
  if (settings.autoImportItemSet) {
    const res = await lcuClient.importItemSet(championId, champName, build);
    if (res.success) anySuccess = true;
    messages.push(res.success ? (isEn ? 'Build OK' : 'Build OK') : (isEn ? 'Build error' : 'Build błąd'));
  }

  if (messages.length > 0) {
    importStatus = {
      lastAction: 'auto',
      success: anySuccess,
      message: `Auto-import (${champName}): ${messages.join(' • ')}`,
      championName: champName,
      timestamp: Date.now(),
    };
    broadcastSnapshot();
  }
}

function registerIpcHandlers(): void {
  ipcMain.handle('lf:getSnapshot', () => buildSnapshot());

  ipcMain.handle('lf:getStaticData', async () => {
    const lang = settingsStore.getSettings().language;
    return ddragon.load(lang);
  });

  ipcMain.handle('lf:updateSettings', async (_ev, partial: Partial<AppSettings>) => {
    const prev = settingsStore.getSettings();
    const flashLocked = isFlashSlotLocked(
      lcuClient.getStatus().phase,
      liveGoldState.isActive || prev.demoMode
    );
    const effectivePartial: Partial<AppSettings> = { ...partial };
    if (flashLocked && effectivePartial.flashSlot !== undefined) {
      delete effectivePartial.flashSlot;
    }
    const updated = settingsStore.updateSettings(effectivePartial);

    if (partial.showDesktopApp !== undefined && mainWindow) {
      if (updated.showDesktopApp) {
        mainWindow.show();
        mainWindow.focus();
      } else {
        mainWindow.hide();
      }
    }

    if (partial.overlayEnabled !== undefined || partial.overlayHotkey !== undefined) {
      applyOverlayHotkey();
      if (!updated.overlayEnabled && overlayWindow?.isVisible()) {
        overlayWindow.hide();
      }
    }

    if (
      (partial.overlayWidth !== undefined || partial.overlayHeight !== undefined) &&
      overlayWindow &&
      !overlayWindow.isDestroyed()
    ) {
      const b = overlayWindow.getBounds();
      const area = screen.getDisplayMatching(b).workArea;
      const w = Math.min(updated.overlayWidth, area.width - 16);
      const h = Math.min(updated.overlayHeight, area.height - 16);
      overlayWindow.setBounds({
        x: Math.round(area.x + (area.width - w) / 2),
        y: Math.round(area.y + (area.height - h) / 2),
        width: Math.round(w),
        height: Math.round(h),
      });
    }

    if (partial.enableTabGoldOverlay !== undefined) {
      updateTabOverlayWindow();
    }

    if (partial.riotApiKey !== undefined || partial.riotRegion !== undefined) {
      lcuClient.setRiotApiConfig(updated.riotApiKey, updated.riotRegion);
    }

    if (
      effectivePartial.flashSlot &&
      effectivePartial.flashSlot !== prev.flashSlot &&
      lcuClient.getStatus().phase === 'ChampSelect' &&
      activeBuild &&
      updated.autoImportSpells
    ) {
      const champName = ddragon.getChampionName(activeBuild.championId);
      importStatus = await lcuClient.importSummonerSpells(
        champName,
        activeBuild.spells,
        updated.flashSlot
      );
    }

    if (partial.language && partial.language !== prev.language) {
      await ddragon.load(updated.language, true);
      rebuildTrayMenu();
    }

    broadcastSnapshot();
    return updated;
  });

  ipcMain.handle('lf:toggleDemoMode', async (_ev, enabled: boolean) => {
    settingsStore.updateSettings({ demoMode: enabled });
    applyOverlayHotkey();
    if (enabled) {
      const b = await fetchBuildFor(103, 'mid', false, false).catch(() => null);
      if (b) myMatchBuild = b;
    } else if (!canShowInGameOverlay()) {
      activeBuild = null;
      myMatchBuild = null;
      if (overlayWindow?.isVisible()) {
        overlayWindow.hide();
      }
    }
    updateTabOverlayWindow();
    rebuildTrayMenu();
    broadcastSnapshot();
  });

  ipcMain.handle('lf:toggleOverlay', (_ev, visible?: boolean) => {
    toggleOverlayWindow(visible);
  });

  ipcMain.handle('lf:resizeOverlay', (_ev, width: number, height: number) => {
    const updated = settingsStore.updateSettings({
      overlayWidth: Math.round(width),
      overlayHeight: Math.round(height),
    });
    if (overlayWindow && !overlayWindow.isDestroyed()) {
      const cur = overlayWindow.getBounds();
      overlayWindow.setBounds({
        x: cur.x,
        y: cur.y,
        width: updated.overlayWidth,
        height: updated.overlayHeight,
      });
    }
    broadcastSnapshot();
  });

  ipcMain.handle('lf:previewTabOverlay', (_ev, durationMs?: number) => {
    triggerTabPreview(durationMs || 5000);
  });

  ipcMain.handle('lf:getChampionBuild', (_ev, championId: number, role: RoleKey, forceRefresh?: boolean) =>
    fetchBuildFor(championId, role, forceRefresh)
  );

  ipcMain.handle('lf:clearActiveBuild', () => {
    activeBuild = null;
    broadcastSnapshot();
  });

  ipcMain.handle('lf:getMetaTierList', async (_ev, role: RoleKey, forceRefresh?: boolean) => {
    const staticData = await ddragon.load(settingsStore.getSettings().language);
    const ids = Object.keys(staticData.champions).map(Number);
    return metaProvider.getTierList(role, staticData.version, ids, forceRefresh);
  });

  ipcMain.handle('lf:getDraftRecommendations', async (_ev, req: DraftRecommendationsRequest) => {
    const staticData = await ddragon.load(settingsStore.getSettings().language);
    return metaProvider.getDraftRecommendations(req, staticData.version);
  });

  ipcMain.handle('lf:importRunes', async (_ev, championId: number, role: RoleKey) => {
    const champName = ddragon.getChampionName(championId);
    const build = await fetchBuildFor(championId, role);
    const status = await lcuClient.importRunes(champName, build);
    importStatus = status;
    broadcastSnapshot();
    return status;
  });

  ipcMain.handle('lf:importSpells', async (_ev, championId: number, role: RoleKey) => {
    const champName = ddragon.getChampionName(championId);
    const build = await fetchBuildFor(championId, role);
    const status = await lcuClient.importSummonerSpells(champName, build.spells, settingsStore.getSettings().flashSlot);
    importStatus = status;
    broadcastSnapshot();
    return status;
  });

  ipcMain.handle('lf:importItemSet', async (_ev, championId: number, role: RoleKey) => {
    const champName = ddragon.getChampionName(championId);
    const build = await fetchBuildFor(championId, role);
    const status = await lcuClient.importItemSet(championId, champName, build);
    importStatus = status;
    broadcastSnapshot();
    return status;
  });

  ipcMain.handle('lf:importAll', async (_ev, championId: number, role: RoleKey) => {
    await runAutoImport(championId, role);
    return importStatus!;
  });

  ipcMain.handle('lf:refreshMetaCache', () => {
    metaProvider.clearCache();
    return { cleared: true };
  });

  ipcMain.handle('lf:testRiotApiKey', () => riotApi.testKey());

  ipcMain.handle('lf:swapLobbyPlayers', (_ev, team: 'blue' | 'red', idxA: number, idxB: number) => {
    const snapLobby = settingsStore.getSettings().demoMode ? buildDemoLobby() : lobbyState;
    const len = team === 'blue' ? snapLobby.allies.length : snapLobby.enemies.length;
    if (len < 2 || idxA < 0 || idxB < 0 || idxA >= len || idxB >= len || idxA === idxB) return;
    if (team === 'blue') {
      const ord = manualBlueOrder && manualBlueOrder.length === len ? [...manualBlueOrder] : Array.from({ length: len }, (_, i) => i);
      [ord[idxA], ord[idxB]] = [ord[idxB], ord[idxA]];
      manualBlueOrder = ord;
    } else {
      const ord = manualRedOrder && manualRedOrder.length === len ? [...manualRedOrder] : Array.from({ length: len }, (_, i) => i);
      [ord[idxA], ord[idxB]] = [ord[idxB], ord[idxA]];
      manualRedOrder = ord;
    }
    broadcastSnapshot();
  });

  ipcMain.handle('lf:resetLaneOrder', () => {
    manualBlueOrder = null;
    manualRedOrder = null;
    broadcastSnapshot();
  });

  ipcMain.on('lf:windowAction', (_ev, action: 'minimize' | 'maximize' | 'hide' | 'quit') => {
    if (!mainWindow) return;
    if (action === 'minimize') mainWindow.minimize();
    else if (action === 'maximize') {
      if (mainWindow.isMaximized()) mainWindow.unmaximize();
      else mainWindow.maximize();
    } else if (action === 'hide') mainWindow.hide();
    else if (action === 'quit') {
      isQuitting = true;
      app.quit();
    }
  });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      mainWindow.show();
      mainWindow.focus();
    }
  });

  app.whenReady().then(async () => {
    const userData = app.getPath('userData');
    settingsStore = new SettingsStore(userData);
    ddragon = new DataDragonService(userData);
    metaProvider = new UGGMetaProvider(userData);
    riotApi = new RiotApiService();

    livePoller = new LiveClientApiPoller(ddragon, (state) => {
      liveGoldState = state;
      lcuClient.setInGameLiveApi(state.isActive);
      if (state.isActive) {
        tabTracker.start();
        lcuClient.ensureInGameScoutedFromLiveData(state);
        if (state.activePlayerChampionId > 0) {
          const role = (state.activePlayerRole || lobbyState.myRole || 'mid') as RoleKey;
          const key = `${state.activePlayerChampionId}:${role}`;
          if (key !== autoLoadedLiveChampKey) {
            autoLoadedLiveChampKey = key;
            void fetchBuildFor(state.activePlayerChampionId, role)
              .then((b) => {
                myMatchBuild = b;
                const bootId = extractRecommendedBootId(b);
                if (bootId > 0) livePoller.setRecommendedBootId(bootId);
                broadcastSnapshot();
              })
              .catch(() => {});
          }
        }
      } else {
        autoLoadedLiveChampKey = '';
        if (!canShowInGameOverlay()) {
          myMatchBuild = null;
          if (overlayWindow?.isVisible()) {
            overlayWindow.hide();
          }
        }
      }
      updateTabOverlayWindow();
      broadcastSnapshot();
    });

    tabTracker = new TabTracker(
      (ev) => {
        if (tabOverlayState.preview) return; // Don't clobber active settings preview
        const settings = settingsStore.getSettings();
        const effectiveLive = settings.demoMode ? true : liveGoldState.isActive;
        if (!effectiveLive && ev.visible) return;
        tabOverlayState = { visible: ev.visible, preview: false, rect: ev.rect };
        updateTabOverlayWindow();
        broadcastSnapshot();
      },
      (hk) => {
        if (!settingsStore.getSettings().overlayEnabled) return;
        if (overlayWindow?.isVisible()) {
          toggleOverlayWindow(false);
        } else if (hk.isLol && canShowInGameOverlay()) {
          toggleOverlayWindow(true, hk.rect);
        }
      }
    );

    lcuClient = new LcuClientService(ddragon, riotApi, {
      onStatusChange: (status) => {
        if (status.phase === 'InProgress') {
          livePoller.start();
        } else {
          livePoller.stop();
          if (status.phase === 'None' || status.phase === 'Lobby' || status.phase === 'Matchmaking' || status.phase === 'EndOfGame') {
            manualBlueOrder = null;
            manualRedOrder = null;
            autoLoadedLiveChampKey = '';
            activeBuild = null;
            myMatchBuild = null;
          }
        }
        broadcastSnapshot();
      },
      onLobbyChange: (lobby) => {
        lobbyState = lobby;
        broadcastSnapshot();
      },
      onMyChampionHovered: (championId, role) => {
        if (championId > 0) {
          void fetchBuildFor(championId, role, false, true).catch(() => {});
        } else {
          activeBuild = null;
          broadcastSnapshot();
        }
      },
      onMyChampionSelected: (championId, role) => {
        void runAutoImport(championId, role);
      },
      onAfterGame: (summary) => {
        settingsStore.addHistoryEntry(summary);
        broadcastSnapshot();
      },
    });

    const initialSettings = settingsStore.getSettings();
    lcuClient.setRiotApiConfig(initialSettings.riotApiKey, initialSettings.riotRegion);

    registerIpcHandlers();
    createWindows();
    createTray();
    applyOverlayHotkey();
    tabTracker.setHotkey(initialSettings.overlayHotkey);
    tabTracker.start();
    lcuClient.start();

    // Load Data Dragon asynchronously so window shows immediately (no preselected champion in Meta)
    void ddragon
      .load(initialSettings.language)
      .then(() => broadcastSnapshot())
      .catch(() => {
        broadcastSnapshot();
      });
  });

  app.on('will-quit', () => {
    globalShortcut.unregisterAll();
    lcuClient?.stop();
    livePoller?.stop();
    tabTracker?.stop();
  });

  app.on('window-all-closed', () => {
    // Keep app running in tray on Windows
  });
}
