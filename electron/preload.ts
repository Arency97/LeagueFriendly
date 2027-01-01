import { contextBridge, ipcRenderer } from 'electron';
import { AppSettings, AppSnapshot, LeagueFriendlyBridge, RoleKey } from '../src/shared/types';

const bridge: LeagueFriendlyBridge = {
  getSnapshot: () => ipcRenderer.invoke('lf:getSnapshot'),
  getStaticData: () => ipcRenderer.invoke('lf:getStaticData'),
  updateSettings: (partial: Partial<AppSettings>) => ipcRenderer.invoke('lf:updateSettings', partial),
  toggleDemoMode: (enabled: boolean) => ipcRenderer.invoke('lf:toggleDemoMode', enabled),
  toggleOverlay: (visible?: boolean) => ipcRenderer.invoke('lf:toggleOverlay', visible),
  resizeOverlay: (width: number, height: number) => ipcRenderer.invoke('lf:resizeOverlay', width, height),
  previewTabOverlay: (durationMs?: number) => ipcRenderer.invoke('lf:previewTabOverlay', durationMs),
  getChampionBuild: (championId: number, role: RoleKey, forceRefresh?: boolean) =>
    ipcRenderer.invoke('lf:getChampionBuild', championId, role, forceRefresh),
  clearActiveBuild: () => ipcRenderer.invoke('lf:clearActiveBuild'),
  getMetaTierList: (role: RoleKey, forceRefresh?: boolean) =>
    ipcRenderer.invoke('lf:getMetaTierList', role, forceRefresh),
  getDraftRecommendations: (req) => ipcRenderer.invoke('lf:getDraftRecommendations', req),
  importRunes: (championId: number, role: RoleKey) => ipcRenderer.invoke('lf:importRunes', championId, role),
  importSpells: (championId: number, role: RoleKey) => ipcRenderer.invoke('lf:importSpells', championId, role),
  importItemSet: (championId: number, role: RoleKey) => ipcRenderer.invoke('lf:importItemSet', championId, role),
  importAll: (championId: number, role: RoleKey) => ipcRenderer.invoke('lf:importAll', championId, role),
  refreshMetaCache: () => ipcRenderer.invoke('lf:refreshMetaCache'),
  testRiotApiKey: () => ipcRenderer.invoke('lf:testRiotApiKey'),
  swapLobbyPlayers: (team: 'blue' | 'red', idxA: number, idxB: number) =>
    ipcRenderer.invoke('lf:swapLobbyPlayers', team, idxA, idxB),
  resetLaneOrder: () => ipcRenderer.invoke('lf:resetLaneOrder'),
  windowAction: (action: 'minimize' | 'maximize' | 'hide' | 'quit') => ipcRenderer.send('lf:windowAction', action),
  onSnapshot: (callback: (snapshot: AppSnapshot) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, snapshot: AppSnapshot) => callback(snapshot);
    ipcRenderer.on('lf:snapshot', listener);
    return () => ipcRenderer.removeListener('lf:snapshot', listener);
  },
};

contextBridge.exposeInMainWorld('leagueFriendly', bridge);
