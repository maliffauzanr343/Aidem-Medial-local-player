import React, { useState } from 'react';
import {
  FolderOpen,
  Monitor,
  MousePointerClick,
  Palette,
  RefreshCw,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import { Button } from '../components/ui/Button';
import { useAidem } from '../context/AidemContext';
import { getAidemBridge } from '../services/bridge';

type SettingsSection = 'library' | 'appearance' | 'playback' | 'interaction';

const SECTIONS: {
  id: SettingsSection;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    id: 'library',
    label: 'Library',
    description: 'Local folders and scanning preferences',
    icon: FolderOpen,
  },
  {
    id: 'appearance',
    label: 'Appearance',
    description: 'Theme, language, and sidebar behavior',
    icon: Palette,
  },
  {
    id: 'playback',
    label: 'Playback',
    description: 'Aspect ratio, skip steps, speed, and subtitles',
    icon: SlidersHorizontal,
  },
  {
    id: 'interaction',
    label: 'Interaction',
    description: 'Video gestures and auto-hide controls',
    icon: MousePointerClick,
  },
];

function SettingRow({
  label,
  description,
  control,
}: {
  label: string;
  description?: string;
  control: React.ReactNode;
}) {
  return (
    <div className="flex flex-col @min-[560px]/main:flex-row @min-[560px]/main:items-center justify-between gap-3 py-4">
      <div className="min-w-0 max-w-lg">
        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{label}</p>
        {description && (
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 leading-relaxed break-words">
            {description}
          </p>
        )}
      </div>
      <div className="shrink-0 max-w-full">{control}</div>
    </div>
  );
}

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 ${
        checked ? 'bg-blue-600 dark:bg-blue-500' : 'bg-slate-300 dark:bg-white/15'
      }`}
    >
      <span
        className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-xs transition-transform ${
          checked ? 'translate-x-6' : 'translate-x-1'
        }`}
      />
    </button>
  );
}

export function SettingsPage() {
  const {
    settings,
    updateSettings,
    resetSettings,
    setSidebarCollapsed,
    librarySourceLabel,
    unavailableCount,
    duplicateCount,
    refreshLibrary,
  } = useAidem();
  const [activeSection, setActiveSection] = useState<SettingsSection>('appearance');
  const bridge = getAidemBridge();

  const selectClass =
    'h-9 min-w-[148px] max-w-full px-3 rounded-lg text-xs font-medium bg-white/75 dark:bg-white/[0.06] text-slate-900 dark:text-slate-100 border border-slate-900/10 dark:border-white/12 focus:outline-none focus:ring-2 focus:ring-blue-500/45 cursor-pointer';

  return (
    <div className="max-w-[1160px] mx-auto grid grid-cols-1 @min-[780px]/main:grid-cols-[216px_minmax(0,1fr)] gap-5 @min-[780px]/main:gap-8 items-start">
      {/* Category Navigation: horizontal tabs on medium/narrow, vertical rail on wide */}
      <nav
        aria-label="Settings categories"
        className="flex flex-wrap @min-[780px]/main:flex-col items-center @min-[780px]/main:items-stretch gap-1.5 @min-[780px]/main:gap-1"
      >
        {SECTIONS.map((sec) => {
          const Icon = sec.icon;
          const active = sec.id === activeSection;
          return (
            <button
              key={sec.id}
              type="button"
              onClick={() => setActiveSection(sec.id)}
              className={`flex items-center gap-2.5 @min-[780px]/main:w-full px-3 py-2 @min-[780px]/main:py-2.5 rounded-xl text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 whitespace-nowrap ${
                active
                  ? 'glass-card text-blue-700 dark:text-blue-300'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.05] hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="text-sm font-medium">{sec.label}</span>
            </button>
          );
        })}

        <div className="ml-auto @min-[780px]/main:ml-0 @min-[780px]/main:pt-4 @min-[780px]/main:mt-4 @min-[780px]/main:border-t border-slate-900/[0.07] dark:border-white/[0.07]">
          <Button
            variant="ghost"
            size="sm"
            className="@min-[780px]/main:w-full @min-[780px]/main:justify-start"
            onClick={resetSettings}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset preferences</span>
          </Button>
        </div>
      </nav>

      {/* Active Category Panel */}
      <div className="glass-card rounded-2xl p-5 @min-[680px]/main:p-6 @min-[960px]/main:p-7 min-w-0">
        {activeSection === 'library' && (
          <div>
            <div className="pb-4 border-b border-slate-900/[0.07] dark:border-white/[0.07]">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Library
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Configure local folders indexed by Aidem. Original media files stay in place and are never moved or duplicated.
              </p>
            </div>

            <div className="divide-y divide-slate-900/[0.06] dark:divide-white/[0.06]">
              <SettingRow
                label="Music directory"
                description={settings.library.musicDirectory}
                control={
                  <Button variant="secondary" size="sm" disabled={!bridge.isDesktopRuntime}>
                    <FolderOpen className="h-3.5 w-3.5" />
                    <span>Browse</span>
                  </Button>
                }
              />
              <SettingRow
                label="Video directory"
                description={settings.library.videoDirectory}
                control={
                  <Button variant="secondary" size="sm" disabled={!bridge.isDesktopRuntime}>
                    <FolderOpen className="h-3.5 w-3.5" />
                    <span>Browse</span>
                  </Button>
                }
              />
              <SettingRow
                label="Refresh library"
                description="Folder picking and disk scanning activate once connected to Electron."
                control={
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={!bridge.isDesktopRuntime}
                    onClick={() => void refreshLibrary()}
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Rescan</span>
                  </Button>
                }
              />
              <SettingRow
                label="Scan subfolders"
                description="Include nested folders when indexing local music and video directories."
                control={
                  <Toggle
                    checked={settings.library.scanSubfolders}
                    label="Scan subfolders"
                    onChange={(val) =>
                      updateSettings((prev) => ({
                        ...prev,
                        library: { ...prev.library, scanSubfolders: val },
                      }))
                    }
                  />
                }
              />
              <SettingRow
                label="Watch folders for changes"
                description="Automatically pick up newly added or removed local media files."
                control={
                  <Toggle
                    checked={settings.library.watchFolders}
                    label="Watch folders"
                    onChange={(val) =>
                      updateSettings((prev) => ({
                        ...prev,
                        library: { ...prev.library, watchFolders: val },
                      }))
                    }
                  />
                }
              />
            </div>

            <div className="mt-5 pt-4 border-t border-slate-900/[0.07] dark:border-white/[0.07] flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <div className="flex items-center gap-2">
                <Monitor className="h-3.5 w-3.5 shrink-0" />
                <span>{librarySourceLabel}</span>
              </div>
              {(unavailableCount > 0 || duplicateCount > 0) && (
                <span className="tabular-nums text-[11px]">
                  {[
                    unavailableCount > 0 ? `${unavailableCount} unavailable` : '',
                    duplicateCount > 0 ? `${duplicateCount} duplicates skipped` : '',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              )}
            </div>
          </div>
        )}

        {activeSection === 'appearance' && (
          <div>
            <div className="pb-4 border-b border-slate-900/[0.07] dark:border-white/[0.07]">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Appearance
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Customize theme, language preference, and sidebar behavior.
              </p>
            </div>

            <div className="divide-y divide-slate-900/[0.06] dark:divide-white/[0.06]">
              <SettingRow
                label="Theme"
                description="Dark theme is the default surface for low-glare desktop viewing."
                control={
                  <div className="inline-flex items-center p-1 rounded-lg border border-slate-900/[0.08] dark:border-white/[0.08] bg-slate-900/[0.04] dark:bg-white/[0.04]">
                    {(['dark', 'light'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() =>
                          updateSettings((prev) => ({
                            ...prev,
                            appearance: { ...prev.appearance, theme: mode },
                          }))
                        }
                        className={`h-7 px-3.5 rounded-md text-xs font-medium capitalize transition-colors cursor-pointer ${
                          settings.appearance.theme === mode
                            ? 'bg-white dark:bg-white/[0.14] text-slate-900 dark:text-slate-100 shadow-xs'
                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                }
              />

              <SettingRow
                label="Language"
                description="Stored as your preferred interface language for future localized builds."
                control={
                  <select
                    aria-label="Language"
                    value={settings.appearance.language}
                    onChange={(e) =>
                      updateSettings((prev) => ({
                        ...prev,
                        appearance: {
                          ...prev.appearance,
                          language: e.target.value as 'en' | 'id',
                        },
                      }))
                    }
                    className={selectClass}
                  >
                    <option value="en" className="dark:bg-[#14171e]">English</option>
                    <option value="id" className="dark:bg-[#14171e]">Bahasa Indonesia</option>
                  </select>
                }
              />

              <SettingRow
                label="Remember sidebar state"
                description="Persist expanded or collapsed sidebar preference between sessions."
                control={
                  <Toggle
                    checked={settings.appearance.rememberSidebarState}
                    label="Remember sidebar state"
                    onChange={(val) =>
                      updateSettings((prev) => ({
                        ...prev,
                        appearance: { ...prev.appearance, rememberSidebarState: val },
                      }))
                    }
                  />
                }
              />

              <SettingRow
                label="Start with sidebar collapsed"
                description="Open Aidem with the icon-only navigation rail when starting a session."
                control={
                  <Toggle
                    checked={settings.appearance.startCollapsed}
                    label="Start with sidebar collapsed"
                    onChange={(val) => {
                      updateSettings((prev) => ({
                        ...prev,
                        appearance: { ...prev.appearance, startCollapsed: val },
                      }));
                      setSidebarCollapsed(val);
                    }}
                  />
                }
              />
            </div>
          </div>
        )}

        {activeSection === 'playback' && (
          <div>
            <div className="pb-4 border-b border-slate-900/[0.07] dark:border-white/[0.07]">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Playback
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Preferences applied when the mpv playback engine is connected in upcoming phases.
              </p>
            </div>

            <div className="divide-y divide-slate-900/[0.06] dark:divide-white/[0.06]">
              <SettingRow
                label="Auto resize ratio"
                description="Default video viewport scaling mode."
                control={
                  <select
                    aria-label="Auto resize ratio"
                    value={settings.playback.autoResizeRatio}
                    onChange={(e) =>
                      updateSettings((prev) => ({
                        ...prev,
                        playback: {
                          ...prev.playback,
                          autoResizeRatio: e.target.value as typeof prev.playback.autoResizeRatio,
                        },
                      }))
                    }
                    className={selectClass}
                  >
                    <option value="fit" className="dark:bg-[#14171e]">Fit to window</option>
                    <option value="fill" className="dark:bg-[#14171e]">Fill window</option>
                    <option value="original" className="dark:bg-[#14171e]">Original size</option>
                    <option value="16:9" className="dark:bg-[#14171e]">16:9</option>
                    <option value="4:3" className="dark:bg-[#14171e]">4:3</option>
                  </select>
                }
              />

              <SettingRow
                label="Volume boost limit"
                description="Maximum software amplification ceiling for quiet local files."
                control={
                  <div className="flex items-center gap-3">
                    <input
                      type="range"
                      min={100}
                      max={200}
                      step={10}
                      value={settings.playback.volumeBoostPercent}
                      onChange={(e) =>
                        updateSettings((prev) => ({
                          ...prev,
                          playback: {
                            ...prev.playback,
                            volumeBoostPercent: Number(e.target.value),
                          },
                        }))
                      }
                      aria-label="Volume boost limit"
                      className="aidem-range w-28"
                    />
                    <span className="text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300 w-10 text-right">
                      {settings.playback.volumeBoostPercent}%
                    </span>
                  </div>
                }
              />

              <SettingRow
                label="Rewind / fast-forward step"
                description="Duration skipped on keyboard or button seek actions."
                control={
                  <select
                    aria-label="Skip duration"
                    value={settings.playback.rewindDurationSec}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      updateSettings((prev) => ({
                        ...prev,
                        playback: {
                          ...prev.playback,
                          rewindDurationSec: val,
                          fastForwardDurationSec: val,
                        },
                      }));
                    }}
                    className={selectClass}
                  >
                    <option value={5} className="dark:bg-[#14171e]">5 seconds</option>
                    <option value={10} className="dark:bg-[#14171e]">10 seconds</option>
                    <option value={15} className="dark:bg-[#14171e]">15 seconds</option>
                    <option value={30} className="dark:bg-[#14171e]">30 seconds</option>
                  </select>
                }
              />

              <SettingRow
                label="Default playback speed"
                description="Initial speed multiplier for newly opened video and audio files."
                control={
                  <select
                    aria-label="Default playback speed"
                    value={settings.playback.defaultPlaybackSpeed}
                    onChange={(e) =>
                      updateSettings((prev) => ({
                        ...prev,
                        playback: {
                          ...prev.playback,
                          defaultPlaybackSpeed: Number(e.target.value),
                        },
                      }))
                    }
                    className={selectClass}
                  >
                    <option value={0.75} className="dark:bg-[#14171e]">0.75×</option>
                    <option value={1} className="dark:bg-[#14171e]">1.0× (Normal)</option>
                    <option value={1.25} className="dark:bg-[#14171e]">1.25×</option>
                    <option value={1.5} className="dark:bg-[#14171e]">1.5×</option>
                    <option value={2} className="dark:bg-[#14171e]">2.0×</option>
                  </select>
                }
              />

              <SettingRow
                label="Preferred subtitle language"
                description="Automatically choose matching subtitle track when available."
                control={
                  <select
                    aria-label="Preferred subtitle language"
                    value={settings.playback.subtitleLanguage}
                    onChange={(e) =>
                      updateSettings((prev) => ({
                        ...prev,
                        playback: { ...prev.playback, subtitleLanguage: e.target.value },
                      }))
                    }
                    className={selectClass}
                  >
                    <option value="English" className="dark:bg-[#14171e]">English</option>
                    <option value="Indonesian" className="dark:bg-[#14171e]">Indonesian</option>
                    <option value="Off" className="dark:bg-[#14171e]">Off by default</option>
                  </select>
                }
              />
            </div>
          </div>
        )}

        {activeSection === 'interaction' && (
          <div>
            <div className="pb-4 border-b border-slate-900/[0.07] dark:border-white/[0.07]">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Interaction
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Configure pointer gestures and auto-hide overlay behavior for the video player.
              </p>
            </div>

            <div className="divide-y divide-slate-900/[0.06] dark:divide-white/[0.06]">
              <SettingRow
                label="On-screen controls"
                description="Display auto-hiding overlay controls on pointer movement over video."
                control={
                  <Toggle
                    checked={settings.interaction.onScreenControls}
                    label="On-screen controls"
                    onChange={(val) =>
                      updateSettings((prev) => ({
                        ...prev,
                        interaction: { ...prev.interaction, onScreenControls: val },
                      }))
                    }
                  />
                }
              />

              <SettingRow
                label="Horizontal swipe to seek"
                description="Drag horizontally across the video surface to scrub the timeline."
                control={
                  <Toggle
                    checked={settings.interaction.swipeToSeek}
                    label="Horizontal swipe to seek"
                    onChange={(val) =>
                      updateSettings((prev) => ({
                        ...prev,
                        interaction: { ...prev.interaction, swipeToSeek: val },
                      }))
                    }
                  />
                }
              />

              <SettingRow
                label="Vertical swipe for volume"
                description="Drag vertically on the video surface to adjust volume."
                control={
                  <Toggle
                    checked={settings.interaction.swipeToAdjustVolume}
                    label="Vertical swipe for volume"
                    onChange={(val) =>
                      updateSettings((prev) => ({
                        ...prev,
                        interaction: { ...prev.interaction, swipeToAdjustVolume: val },
                      }))
                    }
                  />
                }
              />

              <SettingRow
                label="Scroll wheel on timeline to seek"
                description="Fine-tune playback position using mouse wheel scroll."
                control={
                  <Toggle
                    checked={settings.interaction.scrollToSeek}
                    label="Scroll to seek"
                    onChange={(val) =>
                      updateSettings((prev) => ({
                        ...prev,
                        interaction: { ...prev.interaction, scrollToSeek: val },
                      }))
                    }
                  />
                }
              />

              <SettingRow
                label="Double-click for fullscreen"
                description="Toggle fullscreen window when double-clicking the video viewport."
                control={
                  <Toggle
                    checked={settings.interaction.doubleClickFullscreen}
                    label="Double-click fullscreen"
                    onChange={(val) =>
                      updateSettings((prev) => ({
                        ...prev,
                        interaction: { ...prev.interaction, doubleClickFullscreen: val },
                      }))
                    }
                  />
                }
              />

              <SettingRow
                label="Control auto-hide delay"
                description="Idle time before playback controls fade out."
                control={
                  <select
                    aria-label="Control auto-hide delay"
                    value={settings.interaction.controlAutoHideSec}
                    onChange={(e) =>
                      updateSettings((prev) => ({
                        ...prev,
                        interaction: {
                          ...prev.interaction,
                          controlAutoHideSec: Number(e.target.value),
                        },
                      }))
                    }
                    className={selectClass}
                  >
                    <option value={2} className="dark:bg-[#14171e]">2 seconds</option>
                    <option value={3} className="dark:bg-[#14171e]">3 seconds</option>
                    <option value={5} className="dark:bg-[#14171e]">5 seconds</option>
                  </select>
                }
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
