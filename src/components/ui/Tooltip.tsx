import React, { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

interface TooltipProps {
  label: string;
  side?: 'right' | 'top' | 'bottom';
  disabled?: boolean;
  className?: string;
  children: React.ReactNode;
}

/**
 * Portal-rendered tooltip so labels inside collapsed rails, scrollable tables,
 * and floating glass panels are never clipped by ancestor overflow rules.
 */
export function Tooltip({
  label,
  side = 'top',
  disabled = false,
  className = 'inline-flex',
  children,
}: TooltipProps) {
  const triggerRef = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number; ready: boolean }>({
    top: -9999,
    left: -9999,
    ready: false,
  });

  useLayoutEffect(() => {
    if (!visible || disabled) return;
    const trigger = triggerRef.current;
    const tip = tooltipRef.current;
    if (!trigger || !tip) return;

    const r = trigger.getBoundingClientRect();
    const t = tip.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const gap = 8;

    let top = 0;
    let left = 0;

    if (side === 'right') {
      top = r.top + r.height / 2 - t.height / 2;
      left = r.right + gap;
    } else if (side === 'bottom') {
      top = r.bottom + gap;
      left = r.left + r.width / 2 - t.width / 2;
    } else {
      top = r.top - t.height - gap;
      left = r.left + r.width / 2 - t.width / 2;
    }

    if (side === 'top' && top < 6) {
      top = r.bottom + gap;
    } else if (side === 'bottom' && top + t.height > vh - 6) {
      top = r.top - t.height - gap;
    }

    left = Math.max(6, Math.min(left, vw - t.width - 6));
    top = Math.max(6, Math.min(top, vh - t.height - 6));

    setCoords({ top, left, ready: true });
  }, [visible, disabled, side, label]);

  if (disabled) {
    return <>{children}</>;
  }

  return (
    <div
      ref={triggerRef}
      className={`relative ${className}`}
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => {
        setVisible(false);
        setCoords({ top: -9999, left: -9999, ready: false });
      }}
      onFocus={() => setVisible(true)}
      onBlur={() => {
        setVisible(false);
        setCoords({ top: -9999, left: -9999, ready: false });
      }}
    >
      {children}
      {visible &&
        typeof document !== 'undefined' &&
        createPortal(
          <span
            ref={tooltipRef}
            role="tooltip"
            style={{
              position: 'fixed',
              top: coords.top,
              left: coords.left,
              visibility: coords.ready ? 'visible' : 'hidden',
            }}
            className="pointer-events-none z-[65] whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium text-slate-100 bg-slate-900/95 dark:bg-slate-800/95 border border-white/10 shadow-lg"
          >
            {label}
          </span>,
          document.body
        )}
    </div>
  );
}
