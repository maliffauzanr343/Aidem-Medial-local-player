import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export type PopoverPlacement = 'bottom-end' | 'bottom-start' | 'top-end' | 'top-start';

interface PortalPopoverProps {
  open: boolean;
  anchorRef: React.RefObject<HTMLElement | null>;
  onClose: () => void;
  placement?: PopoverPlacement;
  offset?: number;
  className?: string;
  role?: string;
  ariaLabel?: string;
  children: React.ReactNode;
}

const VIEWPORT_PADDING = 10;

/**
 * Portal-based anchored overlay rendered into document.body so floating menus
 * and popovers never get clipped by overflow containers or trapped behind the
 * floating mini-player / glassmorphic stacking contexts.
 */
export function PortalPopover({
  open,
  anchorRef,
  onClose,
  placement = 'bottom-end',
  offset = 8,
  className = '',
  role = 'menu',
  ariaLabel,
  children,
}: PortalPopoverProps) {
  const popoverRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{ top: number; left: number; ready: boolean }>({
    top: -9999,
    left: -9999,
    ready: false,
  });

  useLayoutEffect(() => {
    if (!open) {
      setCoords((prev) => (prev.ready ? { top: -9999, left: -9999, ready: false } : prev));
      return;
    }

    const updatePosition = () => {
      const anchor = anchorRef.current;
      const panel = popoverRef.current;
      if (!anchor || !panel) return;

      const anchorRect = anchor.getBoundingClientRect();
      const panelRect = panel.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;

      const preferTop = placement.startsWith('top');
      const preferEnd = placement.endsWith('end');

      let top = preferTop
        ? anchorRect.top - panelRect.height - offset
        : anchorRect.bottom + offset;

      // Flip vertically if clipped
      if (!preferTop && top + panelRect.height > vh - VIEWPORT_PADDING) {
        const flippedTop = anchorRect.top - panelRect.height - offset;
        if (flippedTop >= VIEWPORT_PADDING) {
          top = flippedTop;
        } else {
          top = Math.max(VIEWPORT_PADDING, vh - panelRect.height - VIEWPORT_PADDING);
        }
      } else if (preferTop && top < VIEWPORT_PADDING) {
        const flippedBottom = anchorRect.bottom + offset;
        if (flippedBottom + panelRect.height <= vh - VIEWPORT_PADDING) {
          top = flippedBottom;
        } else {
          top = VIEWPORT_PADDING;
        }
      }

      let left = preferEnd ? anchorRect.right - panelRect.width : anchorRect.left;

      // Clamp horizontally inside viewport
      if (left + panelRect.width > vw - VIEWPORT_PADDING) {
        left = vw - panelRect.width - VIEWPORT_PADDING;
      }
      if (left < VIEWPORT_PADDING) {
        left = VIEWPORT_PADDING;
      }

      setCoords({ top, left, ready: true });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [open, anchorRef, placement, offset]);

  useEffect(() => {
    if (!open) return;

    const onMouseDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        popoverRef.current?.contains(target) ||
        anchorRef.current?.contains(target)
      ) {
        return;
      }
      onClose();
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };

    window.addEventListener('mousedown', onMouseDown);
    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open, anchorRef, onClose]);

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      ref={popoverRef}
      role={role}
      aria-label={ariaLabel}
      onClick={(e) => e.stopPropagation()}
      onMouseDown={(e) => e.stopPropagation()}
      style={{
        position: 'fixed',
        top: coords.top,
        left: coords.left,
        visibility: coords.ready ? 'visible' : 'hidden',
      }}
      className={`z-[60] max-w-[calc(100vw-20px)] max-h-[calc(100vh-20px)] overflow-y-auto aidem-scroll ${className}`}
    >
      {children}
    </div>,
    document.body
  );
}
