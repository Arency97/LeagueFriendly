import fs from 'fs';
import path from 'path';
import { AfterGameSummary, AppSettings, DEFAULT_SETTINGS } from '../../src/shared/types';

export class SettingsStore {
  private dir: string;
  private settingsPath: string;
  private historyPath: string;
  private settings: AppSettings;
  private history: AfterGameSummary[];

  constructor(userDataDir: string) {
    this.dir = userDataDir;
    fs.mkdirSync(this.dir, { recursive: true });
    this.settingsPath = path.join(this.dir, 'settings.json');
    this.historyPath = path.join(this.dir, 'history.json');
    this.settings = this.loadSettings();
    this.history = this.loadHistory();
  }

  private loadSettings(): AppSettings {
    try {
      if (fs.existsSync(this.settingsPath)) {
        const raw = JSON.parse(fs.readFileSync(this.settingsPath, 'utf-8'));
        const merged = { ...DEFAULT_SETTINGS, ...raw };
        delete (merged as any).demoMode;
        return merged;
      }
    } catch {
      // Ignore corrupt file and fall back to defaults
    }
    return { ...DEFAULT_SETTINGS };
  }

  private loadHistory(): AfterGameSummary[] {
    try {
      if (fs.existsSync(this.historyPath)) {
        const raw = JSON.parse(fs.readFileSync(this.historyPath, 'utf-8'));
        if (Array.isArray(raw)) {
          return raw.slice(0, 20);
        }
      }
    } catch {
      // Ignore corrupt file
    }
    return [];
  }

  getSettings(): AppSettings {
    return { ...this.settings };
  }

  updateSettings(partial: Partial<AppSettings>): AppSettings {
    this.settings = {
      ...this.settings,
      ...partial,
      overlayWidth: Math.max(760, Math.min(1920, Math.round(partial.overlayWidth ?? this.settings.overlayWidth))),
      overlayHeight: Math.max(520, Math.min(1200, Math.round(partial.overlayHeight ?? this.settings.overlayHeight))),
      tabOverlayOffsetY: Math.max(-150, Math.min(150, partial.tabOverlayOffsetY ?? this.settings.tabOverlayOffsetY)),
      tabOverlayScale: Math.max(0.7, Math.min(1.4, partial.tabOverlayScale ?? this.settings.tabOverlayScale)),
      tabOverlayRowGap: Math.max(5.5, Math.min(8.5, partial.tabOverlayRowGap ?? this.settings.tabOverlayRowGap)),
    };
    try {
      fs.writeFileSync(this.settingsPath, JSON.stringify(this.settings, null, 2), 'utf-8');
    } catch {
      // Non-fatal
    }
    return this.getSettings();
  }

  getHistory(): AfterGameSummary[] {
    return [...this.history];
  }

  addHistoryEntry(entry: AfterGameSummary): AfterGameSummary[] {
    const existing = this.history.filter((item) => item.id !== entry.id);
    this.history = [entry, ...existing].slice(0, 20);
    try {
      fs.writeFileSync(this.historyPath, JSON.stringify(this.history, null, 2), 'utf-8');
    } catch {
      // Non-fatal
    }
    return this.getHistory();
  }
}
