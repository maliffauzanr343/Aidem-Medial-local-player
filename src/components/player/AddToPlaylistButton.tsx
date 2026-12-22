import React, { useRef, useState } from 'react';
import { Check, ListPlus, Plus } from 'lucide-react';
import { useAidem } from '../../context/AidemContext';
import type { MediaItem } from '../../types/media';
import { PlaylistNameModal } from '../modals/PlaylistNameModal';
import { PortalPopover, type PopoverPlacement } from '../ui/PortalPopover';
import { Tooltip } from '../ui/Tooltip';

interface AddToPlaylistButtonProps {
  item: MediaItem;
  tone?: 'auto' | 'light';
  size?: 'sm' | 'md';
  placement?: 'top-right' | 'bottom-right' | 'bottom-left';
  tooltipSide?: 'top' | 'bottom' | 'right';
}

export function AddToPlaylistButton({
  item,
  tone = 'auto',
  size = 'md',
  placement = 'bottom-right',
  tooltipSide = 'top',
}: AddToPlaylistButtonProps) {
  const { playlists, addItemToPlaylist, createPlaylistAndAddItem } = useAidem();
  const [open, setOpen] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const btnSize = size === 'sm' ? 'h-7 w-7 rounded-md' : 'h-9 w-9 rounded-full';
  const iconSize = size === 'sm' ? 'h-3.5 w-3.5' : 'h-[18px] w-[18px]';
  const btnTone =
    tone === 'light'
      ? open
        ? 'bg-white/18 text-white'
        : 'text-white/70 hover:text-white hover:bg-white/10'
      : open
      ? 'bg-slate-900/[0.08] dark:bg-white/[0.12] text-slate-900 dark:text-slate-100'
      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.08]';

  const portalPlacement: PopoverPlacement =
    placement === 'top-right'
      ? 'top-end'
      : placement === 'bottom-left'
      ? 'bottom-start'
      : 'bottom-end';

  return (
    <>
      <div className="inline-flex" onClick={(e) => e.stopPropagation()}>
        <Tooltip label="Add to playlist" side={tooltipSide} disabled={open}>
          <button
            ref={triggerRef}
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            aria-label={`Add ${item.title} to playlist`}
            aria-expanded={open}
            aria-haspopup="menu"
            className={`inline-flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 ${btnSize} ${btnTone}`}
          >
            <ListPlus className={iconSize} />
          </button>
        </Tooltip>
      </div>

      <PortalPopover
        open={open}
        anchorRef={triggerRef}
        onClose={() => setOpen(false)}
        placement={portalPlacement}
        ariaLabel="Choose a playlist"
        className="w-56 rounded-xl border border-slate-900/12 dark:border-white/14 bg-white/96 dark:bg-[#151a24]/96 backdrop-blur-2xl shadow-2xl p-1.5 text-xs text-slate-800 dark:text-slate-100"
      >
        <p className="px-2.5 pt-1.5 pb-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
          Add to playlist
        </p>

        {playlists.length === 0 ? (
          <p className="px-2.5 py-2 text-[11px] text-slate-500 dark:text-slate-400">
            No playlists yet.
          </p>
        ) : (
          <div className="max-h-44 overflow-y-auto aidem-scroll space-y-0.5">
            {playlists.map((pl) => {
              const alreadyAdded = pl.items.some((ref) => ref.mediaId === item.id);
              return (
                <button
                  key={pl.id}
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    const result = addItemToPlaylist(pl.id, item);
                    if (result !== 'error') {
                      setOpen(false);
                    }
                  }}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-left hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.09] transition-colors cursor-pointer"
                >
                  <span className="truncate">{pl.name}</span>
                  {alreadyAdded && (
                    <Check className="h-3.5 w-3.5 text-blue-500 dark:text-blue-400 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        )}

        <div className="mt-1 pt-1 border-t border-slate-900/[0.07] dark:border-white/[0.09]">
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setOpen(false);
              setCreateModalOpen(true);
            }}
            className="w-full flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-left font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-600/[0.08] dark:hover:bg-blue-500/[0.14] transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 shrink-0" />
            <span>Create new playlist</span>
          </button>
        </div>
      </PortalPopover>

      <PlaylistNameModal
        open={createModalOpen}
        mode="create"
        onClose={() => setCreateModalOpen(false)}
        onSubmit={(name) => createPlaylistAndAddItem(name, item)}
      />
    </>
  );
}
