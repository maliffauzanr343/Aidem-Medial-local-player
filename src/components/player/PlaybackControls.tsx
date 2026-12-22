import React from 'react';
import {
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useAidem } from '../../context/AidemContext';
import { formatDuration } from '../../utils/format';
import { Tooltip } from '../ui/Tooltip';

interface TransportControlsProps {
  size?: 'sm' | 'lg';
  tone?: 'auto' | 'light';
}

export function TransportControls({
  size = 'sm',
  tone = 'auto',
}: TransportControlsProps) {
  const {
    shuffleEnabled,
    toggleShuffle,
    repeatMode,
    cycleRepeat,
    notifyPlaybackPending,
  } = useAidem();

  const isLarge = size === 'lg';
  const inactiveColor =
    tone === 'light'
      ? 'text-white/70 hover:text-white'
      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100';
  const activeColor =
    tone === 'light'
      ? 'text-blue-300 bg-white/15'
      : 'text-blue-600 dark:text-blue-400 bg-blue-600/10 dark:bg-blue-500/15';
  const playBg =
    tone === 'light'
      ? 'bg-white text-slate-950 hover:bg-white/90'
      : 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-950 hover:opacity-90';

  const iconBtn = isLarge ? 'h-10 w-10 rounded-full' : 'h-8 w-8 rounded-lg';
  const playBtn = isLarge ? 'h-14 w-14 rounded-full' : 'h-9 w-9 rounded-full';

  return (
    <div className={`flex items-center shrink-0 ${isLarge ? 'gap-3 sm:gap-4' : 'gap-1 sm:gap-2'}`}>
      <Tooltip label={shuffleEnabled ? 'Shuffle on' : 'Shuffle off'}>
        <button
          type="button"
          onClick={toggleShuffle}
          aria-label="Toggle shuffle preference"
          className={`inline-flex items-center justify-center transition-colors cursor-pointer ${iconBtn} ${
            shuffleEnabled ? activeColor : inactiveColor
          }`}
        >
          <Shuffle className={isLarge ? 'h-4 w-4' : 'h-3.5 w-3.5'} />
        </button>
      </Tooltip>

      <Tooltip label="Previous (requires mpv engine)">
        <button
          type="button"
          onClick={notifyPlaybackPending}
          aria-label="Previous item"
          className={`inline-flex items-center justify-center transition-colors cursor-pointer ${iconBtn} ${inactiveColor}`}
        >
          <SkipBack className={isLarge ? 'h-5 w-5' : 'h-4 w-4'} />
        </button>
      </Tooltip>

      <Tooltip label="Playback connects in a later phase">
        <button
          type="button"
          onClick={notifyPlaybackPending}
          aria-label="Play (engine not connected yet)"
          className={`inline-flex items-center justify-center transition-transform active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 ${playBtn} ${playBg}`}
        >
          <Play className={`${isLarge ? 'h-6 w-6 ml-0.5' : 'h-4 w-4 ml-0.5'} fill-current`} />
        </button>
      </Tooltip>

      <Tooltip label="Next (requires mpv engine)">
        <button
          type="button"
          onClick={notifyPlaybackPending}
          aria-label="Next item"
          className={`inline-flex items-center justify-center transition-colors cursor-pointer ${iconBtn} ${inactiveColor}`}
        >
          <SkipForward className={isLarge ? 'h-5 w-5' : 'h-4 w-4'} />
        </button>
      </Tooltip>

      <Tooltip
        label={
          repeatMode === 'off'
            ? 'Repeat off'
            : repeatMode === 'all'
            ? 'Repeat all'
            : 'Repeat once'
        }
      >
        <button
          type="button"
          onClick={cycleRepeat}
          aria-label={`Repeat mode: ${repeatMode}`}
          className={`inline-flex items-center justify-center transition-colors cursor-pointer ${iconBtn} ${
            repeatMode !== 'off' ? activeColor : inactiveColor
          }`}
        >
          {repeatMode === 'once' ? (
            <Repeat1 className={isLarge ? 'h-4 w-4' : 'h-3.5 w-3.5'} />
          ) : (
            <Repeat className={isLarge ? 'h-4 w-4' : 'h-3.5 w-3.5'} />
          )}
        </button>
      </Tooltip>
    </div>
  );
}

interface TimelinePreviewProps {
  elapsedSec: number;
  durationSec: number;
  tone?: 'auto' | 'light';
  className?: string;
}

export function TimelinePreview({
  elapsedSec,
  durationSec,
  tone = 'auto',
  className = '',
}: TimelinePreviewProps) {
  const progressPct =
    durationSec > 0 ? Math.min(100, (elapsedSec / durationSec) * 100) : 0;

  const textTone =
    tone === 'light'
      ? 'text-white/70'
      : 'text-slate-500 dark:text-slate-400';
  const trackTone =
    tone === 'light'
      ? 'bg-white/20'
      : 'bg-slate-900/12 dark:bg-white/12';
  const fillTone =
    tone === 'light'
      ? 'bg-white'
      : 'bg-blue-600/80 dark:bg-blue-400/85';

  return (
    <div className={`flex items-center gap-3 w-full ${className}`}>
      <span className={`text-[11px] font-mono tabular-nums w-11 text-right shrink-0 ${textTone}`}>
        {formatDuration(elapsedSec)}
      </span>
      <div
        className={`relative flex-1 h-1 rounded-full overflow-hidden ${trackTone}`}
        title="Timeline scrubbing activates with mpv playback"
      >
        <div
          className={`h-full rounded-full ${fillTone}`}
          style={{ width: `${progressPct}%` }}
        />
      </div>
      <span className={`text-[11px] font-mono tabular-nums w-11 shrink-0 ${textTone}`}>
        {formatDuration(durationSec)}
      </span>
    </div>
  );
}

interface VolumeControlProps {
  tone?: 'auto' | 'light';
  widthClass?: string;
  showValue?: boolean;
}

export function VolumeControl({
  tone = 'auto',
  widthClass = 'w-full max-w-[160px]',
  showValue = false,
}: VolumeControlProps) {
  const { volume, setVolume, muted, toggleMute } = useAidem();
  const displayVolume = muted ? 0 : volume;
  const iconTone =
    tone === 'light'
      ? 'text-white/80 hover:text-white'
      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100';
  const valueTone =
    tone === 'light'
      ? 'text-white/55'
      : 'text-slate-500 dark:text-slate-400';

  const rangeVars = {
    '--range-percent': `${displayVolume}%`,
    '--range-fill-color': tone === 'light' ? '#f8fafc' : 'var(--aidem-text)',
    '--range-track-color':
      tone === 'light' ? 'rgba(255, 255, 255, 0.24)' : 'rgba(148, 163, 184, 0.34)',
  } as React.CSSProperties;

  return (
    <div className={`flex items-center gap-2 min-w-0 ${widthClass}`}>
      <Tooltip label={muted ? 'Unmute preference' : 'Mute preference'}>
        <button
          type="button"
          onClick={toggleMute}
          aria-label={muted ? 'Unmute' : 'Mute'}
          className={`inline-flex items-center justify-center h-8 w-8 rounded-lg shrink-0 transition-colors cursor-pointer ${iconTone}`}
        >
          {muted || volume === 0 ? (
            <VolumeX className="h-4 w-4" />
          ) : (
            <Volume2 className="h-4 w-4" />
          )}
        </button>
      </Tooltip>
      <input
        type="range"
        min={0}
        max={100}
        value={displayVolume}
        style={rangeVars}
        onChange={(e) => {
          const val = Number(e.target.value);
          setVolume(val);
          if (val > 0 && muted) toggleMute();
        }}
        aria-label="Volume level preference"
        className="aidem-range flex-1 min-w-[72px] w-full"
      />
      {showValue && (
        <span className={`text-[11px] font-mono tabular-nums w-8 text-right shrink-0 ${valueTone}`}>
          {displayVolume}%
        </span>
      )}
    </div>
  );
}
