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
  ImportStatus,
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
import { emptyLiveGoldState, LiveClientApiPoller } from './services/liveClientApi';
import { TabTracker } from './services/tabTracker';
import { buildDemoAfterGame, buildDemoLiveGold, buildDemoLobby } from './services/demoData';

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
let importStatus: ImportStatus | null = null;
let tabOverlayState: TabOverlayState = { visible: false, preview: false, rect: null };
let previewTimer: NodeJS.Timeout | null = null;
let registeredHotkey = '';
let snapshotThrottle: NodeJS.Timeout | null = null;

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
    lobby: demo ? buildDemoLobby() : lobbyState,
    activeBuild,
    liveGold: demo ? buildDemoLiveGold(ddragon) : liveGoldState,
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

  if (!settings.overlayEnabled || !settings.overlayHotkey) return;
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

function toggleOverlayWindow(forceVisible?: boolean): void {
  if (!overlayWindow || overlayWindow.isDestroyed()) return;
  const settings = settingsStore.getSettings();
  if (!settings.overlayEnabled && forceVisible !== false) return;

  const target = forceVisible !== undefined ? forceVisible : !overlayWindow.isVisible();
  if (target) {
    const display = screen.getPrimaryDisplay();
    const { x, y, width, height } = display.workArea;
    overlayWindow.setBounds({
      x: Math.round(x + (width - 980) / 2),
      y: Math.round(y + (height - 640) / 2),
      width: 980,
      height: 640,
    });
    overlayWindow.show();
    overlayWindow.focus();
  } else {
    overlayWindow.hide();
  }
  broadcastSnapshot();
}

function updateTabOverlayWindow(): void {
  if (!tabGoldWindow || tabGoldWindow.isDestroyed()) return;
  const settings = settingsStore.getSettings();
  const effectiveLive = settings.demoMode ? true : liveGoldState.isActive;
  const shouldShow =
    settings.enableTabGoldOverlay &&
    effectiveLive &&
    (tabOverlayState.preview || tabOverlayState.visible);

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
    width: 980,
    height: 640,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    skipTaskbar: true,
    resizable: false,
    show: false,
    backgroundColor: '#00000000',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });
  overlayWindow.setAlwaysOnTop(true, 'screen-saver');
  void overlayWindow.loadURL(getWindowUrl('overlay'));
  overlayWindow.on('hide', () => broadcastSnapshot());
  overlayWindow.on('show', () => broadcastSnapshot());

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

function createTray(): void {
  tray = new Tray(createTrayIcon());
  tray.setToolTip('LeagueFriendly — Asystent LoL');
  const rebuildMenu = () => {
    const settings = settingsStore.getSettings();
    const menu = Menu.buildFromTemplate([
      {
        label: 'Otwórz LeagueFriendly',
        click: () => {
          mainWindow?.show();
          mainWindow?.focus();
        },
      },
      {
        label: `Nakładka w grze (${settings.overlayHotkey.replace('CommandOrControl', 'Ctrl')})`,
        click: () => toggleOverlayWindow(),
      },
      {
        label: 'Podgląd nakładki Tab (5s)',
        click: () => triggerTabPreview(5000),
      },
      {
        label: 'Tryb Demo',
        type: 'checkbox',
        checked: settings.demoMode,
        click: (item) => {
          settingsStore.updateSettings({ demoMode: item.checked });
          broadcastSnapshot();
          rebuildMenu();
        },
      },
      { type: 'separator' },
      {
        label: 'Zakończ',
        click: () => {
          isQuitting = true;
          app.quit();
        },
      },
    ]);
    tray?.setContextMenu(menu);
  };
  rebuildMenu();
  tray.on('double-click', () => {
    mainWindow?.show();
    mainWindow?.focus();
  });
}

async function fetchBuildFor(championId: number, role: RoleKey, forceRefresh = false): Promise<ChampionBuild> {
  const staticData = await ddragon.load(settingsStore.getSettings().language);
  const build = await metaProvider.getBuild(championId, role, staticData.version, staticData.runeTrees, forceRefresh);
  activeBuild = build;
  broadcastSnapshot();
  return build;
}

async function runAutoImport(championId: number, role: RoleKey): Promise<void> {
  const settings = settingsStore.getSettings();
  const champName = ddragon.getChampionName(championId);
  const build = await fetchBuildFor(championId, role);

  const messages: string[] = [];
  let anySuccess = false;

  if (settings.autoImportRunes) {
    const res = await lcuClient.importRunes(champName, build);
    if (res.success) anySuccess = true;
    messages.push(res.success ? 'Runy OK' : 'Runy błąd');
  }
  if (settings.autoImportSpells) {
    const res = await lcuClient.importSummonerSpells(champName, build.spells, settings.flashSlot);
    if (res.success) anySuccess = true;
    messages.push(res.success ? 'Czary OK' : 'Czary błąd');
  }
  if (settings.autoImportItemSet) {
    const res = await lcuClient.importItemSet(championId, champName, build);
    if (res.success) anySuccess = true;
    messages.push(res.success ? 'Build OK' : 'Build błąd');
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
    const updated = settingsStore.updateSettings(partial);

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

    if (partial.enableTabGoldOverlay !== undefined) {
      updateTabOverlayWindow();
    }

    if (partial.riotApiKey !== undefined || partial.riotRegion !== undefined) {
      lcuClient.setRiotApiConfig(updated.riotApiKey, updated.riotRegion);
    }

    if (
      partial.flashSlot &&
      partial.flashSlot !== prev.flashSlot &&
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
    }

    broadcastSnapshot();
    return updated;
  });

  ipcMain.handle('lf:toggleDemoMode', async (_ev, enabled: boolean) => {
    settingsStore.updateSettings({ demoMode: enabled });
    if (enabled) {
      await fetchBuildFor(103, 'mid').catch(() => {});
    }
    updateTabOverlayWindow();
    broadcastSnapshot();
  });

  ipcMain.handle('lf:toggleOverlay', (_ev, visible?: boolean) => {
    toggleOverlayWindow(visible);
  });

  ipcMain.handle('lf:previewTabOverlay', (_ev, durationMs?: number) => {
    triggerTabPreview(durationMs || 5000);
  });

  ipcMain.handle('lf:getChampionBuild', (_ev, championId: number, role: RoleKey, forceRefresh?: boolean) =>
    fetchBuildFor(championId, role, forceRefresh)
  );

  ipcMain.handle('lf:getMetaTierList', async (_ev, role: RoleKey, forceRefresh?: boolean) => {
    const staticData = await ddragon.load(settingsStore.getSettings().language);
    const ids = Object.keys(staticData.champions).map(Number);
    return metaProvider.getTierList(role, staticData.version, ids, forceRefresh);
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
      }
      updateTabOverlayWindow();
      broadcastSnapshot();
    });

    tabTracker = new TabTracker((ev) => {
      if (tabOverlayState.preview) return; // Don't clobber active settings preview
      tabOverlayState = { visible: ev.visible, preview: false, rect: ev.rect };
      updateTabOverlayWindow();
      broadcastSnapshot();
    });

    lcuClient = new LcuClientService(ddragon, riotApi, {
      onStatusChange: (status) => {
        if (status.phase === 'InProgress') {
          livePoller.start();
          tabTracker.start();
        } else {
          livePoller.stop();
          tabTracker.stop();
        }
        broadcastSnapshot();
      },
      onLobbyChange: (lobby) => {
        lobbyState = lobby;
        broadcastSnapshot();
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
    lcuClient.start();

    // Load Data Dragon & initial Ahri build asynchronously so window shows immediately
    void ddragon
      .load(initialSettings.language)
      .then(() => fetchBuildFor(103, 'mid'))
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
