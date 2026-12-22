import React, { useEffect, useState } from 'react';
import { Film, Folder, Music2 } from 'lucide-react';
import type { ArtworkPalette } from '../../types/media';

interface ArtworkProps {
  palette?: ArtworkPalette;
  imageUrl?: string;
  alt?: string;
  aspect?: 'square' | 'video';
  rounded?: 'sm' | 'md' | 'lg' | 'xl';
  kind?: 'audio' | 'video' | 'folder';
  className?: string;
  children?: React.ReactNode;
}

const radiusMap = {
  sm: 'rounded-md',
  md: 'rounded-lg',
  lg: 'rounded-xl',
  xl: 'rounded-2xl',
};

function GeometricMotif({ palette }: { palette: ArtworkPalette }) {
  const { accent, variant } = palette;
  switch (variant) {
    case 'horizon':
      return (
        <svg
          viewBox="0 0 160 160"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 h-full w-full opacity-55"
          aria-hidden="true"
        >
          <circle cx="80" cy="68" r="24" fill={accent} fillOpacity="0.26" />
          <path d="M0 98 Q40 84 80 96 T160 92 L160 160 L0 160 Z" fill={accent} fillOpacity="0.16" />
          <line x1="0" y1="112" x2="160" y2="112" stroke={accent} strokeOpacity="0.22" strokeWidth="1" />
        </svg>
      );
    case 'wave':
      return (
        <svg
          viewBox="0 0 160 160"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 h-full w-full opacity-55"
          aria-hidden="true"
        >
          <path d="M0 80 Q40 44 80 80 T160 80" fill="none" stroke={accent} strokeOpacity="0.38" strokeWidth="1.5" />
          <path d="M0 98 Q40 62 80 98 T160 98" fill="none" stroke={accent} strokeOpacity="0.24" strokeWidth="1.25" />
          <path d="M0 116 Q40 80 80 116 T160 116" fill="none" stroke={accent} strokeOpacity="0.16" strokeWidth="1" />
        </svg>
      );
    case 'strata':
      return (
        <svg
          viewBox="0 0 160 160"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 h-full w-full opacity-50"
          aria-hidden="true"
        >
          <rect x="0" y="34" width="160" height="18" fill={accent} fillOpacity="0.09" />
          <rect x="0" y="64" width="160" height="24" fill={accent} fillOpacity="0.16" />
          <rect x="0" y="102" width="160" height="14" fill={accent} fillOpacity="0.22" />
          <rect x="0" y="128" width="160" height="32" fill={accent} fillOpacity="0.11" />
        </svg>
      );
    case 'prism':
      return (
        <svg
          viewBox="0 0 160 160"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 h-full w-full opacity-55"
          aria-hidden="true"
        >
          <polygon points="80,26 132,126 28,126" fill={accent} fillOpacity="0.12" stroke={accent} strokeOpacity="0.28" strokeWidth="1" />
          <polygon points="80,50 112,114 48,114" fill={accent} fillOpacity="0.16" />
        </svg>
      );
    case 'arch':
      return (
        <svg
          viewBox="0 0 160 160"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 h-full w-full opacity-55"
          aria-hidden="true"
        >
          <path d="M40 160 L40 82 A40 40 0 0 1 120 82 L120 160 Z" fill={accent} fillOpacity="0.16" />
          <path d="M58 160 L58 92 A22 22 0 0 1 102 92 L102 160 Z" fill={accent} fillOpacity="0.18" />
        </svg>
      );
    case 'orb':
      return (
        <svg
          viewBox="0 0 160 160"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 h-full w-full opacity-60"
          aria-hidden="true"
        >
          <circle cx="80" cy="80" r="46" fill="none" stroke={accent} strokeOpacity="0.24" strokeWidth="1" />
          <circle cx="80" cy="80" r="28" fill={accent} fillOpacity="0.18" />
          <circle cx="102" cy="58" r="10" fill={accent} fillOpacity="0.24" />
        </svg>
      );
    case 'grid':
      return (
        <svg
          viewBox="0 0 160 160"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 h-full w-full opacity-45"
          aria-hidden="true"
        >
          <line x1="40" y1="0" x2="40" y2="160" stroke={accent} strokeOpacity="0.2" strokeWidth="1" />
          <line x1="80" y1="0" x2="80" y2="160" stroke={accent} strokeOpacity="0.2" strokeWidth="1" />
          <line x1="120" y1="0" x2="120" y2="160" stroke={accent} strokeOpacity="0.2" strokeWidth="1" />
          <line x1="0" y1="40" x2="160" y2="40" stroke={accent} strokeOpacity="0.2" strokeWidth="1" />
          <line x1="0" y1="80" x2="160" y2="80" stroke={accent} strokeOpacity="0.2" strokeWidth="1" />
          <line x1="0" y1="120" x2="160" y2="120" stroke={accent} strokeOpacity="0.2" strokeWidth="1" />
          <rect x="40" y="40" width="40" height="40" fill={accent} fillOpacity="0.16" />
          <rect x="80" y="80" width="40" height="40" fill={accent} fillOpacity="0.12" />
        </svg>
      );
    case 'vinyl':
    default:
      return (
        <svg
          viewBox="0 0 160 160"
          preserveAspectRatio="xMidYMid slice"
          className="absolute inset-0 h-full w-full opacity-55"
          aria-hidden="true"
        >
          <circle cx="80" cy="80" r="54" fill="none" stroke={accent} strokeOpacity="0.2" strokeWidth="1" />
          <circle cx="80" cy="80" r="38" fill="none" stroke={accent} strokeOpacity="0.24" strokeWidth="1" />
          <circle cx="80" cy="80" r="14" fill={accent} fillOpacity="0.28" />
        </svg>
      );
  }
}

export function Artwork({
  palette,
  imageUrl,
  alt = '',
  aspect = 'square',
  rounded = 'lg',
  kind = 'audio',
  className = '',
  children,
}: ArtworkProps) {
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    setImageError(false);
  }, [imageUrl]);

  const showImage = Boolean(imageUrl && !imageError);
  const aspectClass = aspect === 'video' ? 'aspect-video' : 'aspect-square';
  const Icon = kind === 'video' ? Film : kind === 'folder' ? Folder : Music2;

  return (
    <div
      className={`relative overflow-hidden select-none border border-black/[0.06] dark:border-white/[0.08] ${
        showImage || palette
          ? ''
          : 'bg-slate-200/75 dark:bg-white/[0.05] text-slate-500/70 dark:text-white/30'
      } ${aspectClass} ${radiusMap[rounded]} ${className}`}
      style={
        !showImage && palette
          ? {
              background: `linear-gradient(140deg, ${palette.primary} 0%, ${palette.secondary} 100%)`,
            }
          : undefined
      }
    >
      {showImage ? (
        <img
          src={imageUrl}
          alt={alt}
          onError={() => setImageError(true)}
          className="absolute inset-0 h-full w-full object-cover"
        />
      ) : (
        <>
          {palette && <GeometricMotif palette={palette} />}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <Icon
              className={`h-1/4 w-1/4 max-h-9 max-w-9 ${
                palette ? 'text-white/35' : 'text-slate-500/55 dark:text-white/25'
              }`}
              strokeWidth={1.5}
            />
          </div>
        </>
      )}
      {children}
    </div>
  );
}
