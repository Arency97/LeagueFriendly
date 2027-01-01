import React, { useState } from 'react';
import { Monitor, Eye, Coins, Download, Lock, ShieldCheck, RefreshCw } from 'lucide-react';
import { AppSettings } from '../shared/types';
import { getTranslations } from '../shared/i18n';

interface SettingsViewProps {
  settings: AppSettings;
  flashLocked?: boolean;
  onUpdate: (partial: Partial<AppSettings>) => Promise<void>;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ settings, flashLocked = false, onUpdate }) => {
  const t = getTranslations(settings.language);
  const [cacheMsg, setCacheMsg] = useState('');
  const [apiTest, setApiTest] = useState<{ ok: boolean; message: string } | null>(null);
  const [testingApi, setTestingApi] = useState(false);

  const handleTestApiKey = async () => {
    setTestingApi(true);
    setApiTest(null);
    try {
      const res = await window.leagueFriendly.testRiotApiKey();
      setApiTest(res);
    } finally {
      setTestingApi(false);
    }
  };

  const Toggle: React.FC<{
    checked: boolean;
    onChange: (val: boolean) => void;
    label: string;
    description: string;
  }> = ({ checked, onChange, label, description }) => (
    <div className="flex items-center justify-between gap-4 py-2.5">
      <div>
        <div className="text-xs font-bold text-slate-100">{label}</div>
        <div className="text-[11px] text-slate-400 mt-0.5">{description}</div>
      </div>
      <button
        type="button"
        onClick={() => onChange(!checked)}
        className={`w-11 h-6 rounded-full transition relative shrink-0 border ${
          checked
            ? 'bg-hextech-cyan/30 border-hextech-cyan'
            : 'bg-obsidian-900 border-obsidian-500'
        }`}
      >
        <span
          className={`block w-4 h-4 rounded-full transition-transform ${
            checked ? 'translate-x-5 bg-hextech-cyan' : 'translate-x-1 bg-slate-400'
          }`}
        />
      </button>
    </div>
  );

  const handleClearCache = async () => {
    await window.leagueFriendly.refreshMetaCache();
    setCacheMsg(t.settings.cacheCleared);
    setTimeout(() => setCacheMsg(''), 3000);
  };

  return (
    <div className="space-y-4 max-w-4xl">
      {/* Desktop App Visibility */}
      <div className="lf-card rounded-xl p-4 space-y-1">
        <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-hextech-gold mb-1">
          <Monitor className="w-4 h-4" />
          <span>{t.settings.desktopCardTitle}</span>
        </div>
        <Toggle
          checked={settings.showDesktopApp}
          onChange={(v) => void onUpdate({ showDesktopApp: v })}
          label={t.settings.showDesktopLabel}
          description={t.settings.showDesktopDesc}
        />
      </div>

      {/* In-Game Overlay (Ctrl+Z) */}
      <div className="lf-card rounded-xl p-4 space-y-2">
        <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-hextech-cyan mb-1">
          <Eye className="w-4 h-4" />
          <span>{t.settings.overlayCardTitle}</span>
        </div>
        <Toggle
          checked={settings.overlayEnabled}
          onChange={(v) => void onUpdate({ overlayEnabled: v })}
          label={t.settings.overlayEnableLabel}
          description={t.settings.overlayEnableDesc}
        />
        <div className="flex items-center justify-between pt-2 border-t border-obsidian-600/50">
          <div>
            <div className="text-xs font-bold text-slate-100">{t.settings.hotkeyLabel}</div>
            <div className="text-[11px] text-slate-400">{t.settings.hotkeyDesc}</div>
          </div>
          <select
            value={settings.overlayHotkey}
            onChange={(e) => void onUpdate({ overlayHotkey: e.target.value })}
            className="bg-obsidian-900 border border-obsidian-500 rounded-lg px-3 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-hextech-cyan"
          >
            {t.settings.hotkeyOptions.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-obsidian-600/50">
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-300 font-semibold">{t.settings.overlayWidthLabel}</span>
              <span className="text-hextech-cyan tabular-nums font-bold">{settings.overlayWidth || 1080} px</span>
            </div>
            <input
              type="range"
              min={760}
              max={1600}
              step={10}
              value={settings.overlayWidth || 1080}
              onChange={(e) => void onUpdate({ overlayWidth: Number(e.target.value) })}
              className="w-full accent-[#0AC8B9]"
            />
          </div>
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-300 font-semibold">{t.settings.overlayHeightLabel}</span>
              <span className="text-hextech-cyan tabular-nums font-bold">{settings.overlayHeight || 820} px</span>
            </div>
            <input
              type="range"
              min={540}
              max={1100}
              step={10}
              value={settings.overlayHeight || 820}
              onChange={(e) => void onUpdate({ overlayHeight: Number(e.target.value) })}
              className="w-full accent-[#0AC8B9]"
            />
          </div>
        </div>
      </div>

      {/* Tab Gold Overlay */}
      <div className="lf-card rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-hextech-gold">
            <Coins className="w-4 h-4" />
            <span>{t.settings.tabCardTitle}</span>
          </div>
          <button
            onClick={() => void window.leagueFriendly.previewTabOverlay(5000)}
            className="px-3 py-1.5 rounded-lg text-xs font-bold bg-hextech-gold/20 border border-hextech-gold/60 text-hextech-goldLight hover:bg-hextech-gold/30 transition"
          >
            {t.settings.tabPreviewBtn}
          </button>
        </div>

        <Toggle
          checked={settings.enableTabGoldOverlay}
          onChange={(v) => void onUpdate({ enableTabGoldOverlay: v })}
          label={t.settings.tabEnableLabel}
          description={t.settings.tabEnableDesc}
        />

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2 border-t border-obsidian-600/50">
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-300 font-semibold">{t.settings.offsetYLabel}</span>
              <span className="text-hextech-cyan tabular-nums font-bold">{settings.tabOverlayOffsetY} px</span>
            </div>
            <input
              type="range"
              min={-150}
              max={150}
              step={5}
              value={settings.tabOverlayOffsetY}
              onChange={(e) => void onUpdate({ tabOverlayOffsetY: Number(e.target.value) })}
              className="w-full accent-[#0AC8B9]"
            />
          </div>
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-300 font-semibold">{t.settings.scaleLabel}</span>
              <span className="text-hextech-cyan tabular-nums font-bold">{Math.round(settings.tabOverlayScale * 100)}%</span>
            </div>
            <input
              type="range"
              min={0.7}
              max={1.4}
              step={0.05}
              value={settings.tabOverlayScale}
              onChange={(e) => void onUpdate({ tabOverlayScale: Number(e.target.value) })}
              className="w-full accent-[#0AC8B9]"
            />
          </div>
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-slate-300 font-semibold">{t.settings.rowGapLabel}</span>
              <span className="text-hextech-cyan tabular-nums font-bold">{(settings.tabOverlayRowGap ?? 7.0).toFixed(1)} vh</span>
            </div>
            <input
              type="range"
              min={5.5}
              max={8.5}
              step={0.1}
              value={settings.tabOverlayRowGap ?? 7.0}
              onChange={(e) => void onUpdate({ tabOverlayRowGap: Number(e.target.value) })}
              className="w-full accent-[#0AC8B9]"
            />
          </div>
        </div>
      </div>

      {/* Auto-Import */}
      <div className="lf-card rounded-xl p-4 space-y-1">
        <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-emerald-300 mb-1">
          <Download className="w-4 h-4" />
          <span>{t.settings.autoImportCardTitle}</span>
        </div>
        <Toggle
          checked={settings.autoImportRunes}
          onChange={(v) => void onUpdate({ autoImportRunes: v })}
          label={t.settings.autoRunesLabel}
          description={t.settings.autoRunesDesc}
        />
        <Toggle
          checked={settings.autoImportSpells}
          onChange={(v) => void onUpdate({ autoImportSpells: v })}
          label={t.settings.autoSpellsLabel}
          description={t.settings.autoSpellsDesc}
        />
        <Toggle
          checked={settings.autoImportItemSet}
          onChange={(v) => void onUpdate({ autoImportItemSet: v })}
          label={t.settings.autoItemsLabel}
          description={t.settings.autoItemsDesc}
        />

        <div className="flex items-center justify-between pt-3 mt-1 border-t border-obsidian-600/50">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-100">
              <span>{t.settings.flashPosLabel}</span>
              {flashLocked && <Lock className="w-3 h-3 text-slate-400" />}
            </div>
            <div className="text-[11px] text-slate-400">{t.settings.flashPosDesc}</div>
            {flashLocked && (
              <div className="text-[10px] text-amber-300/90 mt-0.5">{t.settings.flashLockedNote}</div>
            )}
          </div>
          <div className="flex gap-1.5">
            {(['D', 'F'] as const).map((key) => (
              <button
                key={key}
                disabled={flashLocked}
                onClick={() => {
                  if (flashLocked) return;
                  void onUpdate({ flashSlot: key });
                }}
                className={`w-10 h-8 rounded-lg text-xs font-extrabold border transition ${
                  flashLocked ? 'opacity-50 cursor-not-allowed' : ''
                } ${
                  settings.flashSlot === key
                    ? 'bg-hextech-gold/25 border-hextech-gold text-hextech-goldLight'
                    : flashLocked
                    ? 'bg-obsidian-900 border-obsidian-600 text-slate-500'
                    : 'bg-obsidian-900 border-obsidian-600 text-slate-400 hover:text-white'
                }`}
              >
                {key}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* API, Language & Riot Disclaimer */}
      <div className="lf-card rounded-xl p-4 space-y-3">
        <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-300">
          <ShieldCheck className="w-4 h-4 text-hextech-gold" />
          <span>{t.settings.apiCardTitle}</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">
              {t.settings.apiKeyLabel}
            </label>
            <div className="flex items-center gap-2">
              <input
                type="password"
                value={settings.riotApiKey}
                onChange={(e) => {
                  setApiTest(null);
                  void onUpdate({ riotApiKey: e.target.value });
                }}
                placeholder="RGAPI-..."
                className="flex-1 px-3 py-1.5 rounded-lg bg-obsidian-900 border border-obsidian-600 text-xs text-slate-100 focus:outline-none focus:border-hextech-cyan"
              />
              <button
                type="button"
                onClick={() => void handleTestApiKey()}
                disabled={testingApi || !settings.riotApiKey}
                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-obsidian-800 border border-hextech-cyan/50 text-hextech-cyan hover:bg-hextech-cyan/15 transition disabled:opacity-50 shrink-0"
              >
                {testingApi ? t.settings.testingKeyBtn : t.settings.testKeyBtn}
              </button>
            </div>
            <p className="text-[10px] text-slate-500 mt-1">{t.settings.apiKeyHint}</p>
            {apiTest && (
              <div className={`text-[11px] mt-1 font-medium ${apiTest.ok ? 'text-emerald-300' : 'text-rose-300'}`}>
                {apiTest.message}
              </div>
            )}
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">
              {t.settings.regionLabel}
            </label>
            <select
              value={settings.riotRegion}
              onChange={(e) => void onUpdate({ riotRegion: e.target.value })}
              className="w-full px-3 py-1.5 rounded-lg bg-obsidian-900 border border-obsidian-600 text-xs text-slate-100 focus:outline-none focus:border-hextech-cyan"
            >
              {['EUN1', 'EUW1', 'NA1', 'KR', 'TR1', 'RU'].map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center justify-between flex-wrap gap-3 pt-2 border-t border-obsidian-600/50">
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-semibold text-slate-300">{t.settings.languageLabel}</span>
            <div className="flex items-center bg-obsidian-900 border border-obsidian-600 rounded-lg p-0.5 gap-0.5">
              {([
                { code: 'pl_PL' as const, label: 'Polski (PL)' },
                { code: 'en_US' as const, label: 'English (EN)' },
              ]).map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => void onUpdate({ language: opt.code })}
                  className={`px-3 py-1 rounded-md text-xs font-bold transition ${
                    settings.language === opt.code
                      ? 'bg-hextech-cyan text-obsidian-950 shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
          <button
            onClick={() => void handleClearCache()}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-obsidian-800 border border-obsidian-500 text-slate-200 hover:border-hextech-cyan transition"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>{t.settings.refreshCacheBtn}</span>
          </button>
        </div>
        {cacheMsg && <div className="text-[11px] text-emerald-300">{cacheMsg}</div>}

        <div className="text-[10px] leading-relaxed text-slate-500 pt-2 border-t border-obsidian-600/40">
          LeagueFriendly isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone
          officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties
          are trademarks or registered trademarks of Riot Games, Inc.
        </div>
      </div>
    </div>
  );
};
