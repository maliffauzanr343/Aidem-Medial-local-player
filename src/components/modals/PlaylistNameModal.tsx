import React, { useEffect, useState } from 'react';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

interface PlaylistNameModalProps {
  open: boolean;
  mode: 'create' | 'rename' | 'save-queue';
  initialName?: string;
  onClose: () => void;
  onSubmit: (name: string) => void;
}

export function PlaylistNameModal({
  open,
  mode,
  initialName = '',
  onClose,
  onSubmit,
}: PlaylistNameModalProps) {
  const [name, setName] = useState(initialName);

  useEffect(() => {
    if (open) setName(initialName);
  }, [open, initialName]);

  const trimmed = name.trim();

  const title =
    mode === 'create'
      ? 'Create Playlist'
      : mode === 'rename'
      ? 'Rename Playlist'
      : 'Save Queue as Playlist';

  const description =
    mode === 'create'
      ? 'New playlists start empty. Add music or videos from your library anytime.'
      : mode === 'rename'
      ? 'Choose a new name for this playlist.'
      : 'Create a new playlist containing every item currently in your queue.';

  const confirmLabel =
    mode === 'create' ? 'Create' : mode === 'rename' ? 'Save' : 'Save Playlist';

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!trimmed) return;
    onSubmit(trimmed);
    onClose();
  };

  return (
    <Modal open={open} title={title} description={description} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label
            htmlFor="playlist-name-input"
            className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2"
          >
            Playlist name
          </label>
          <input
            id="playlist-name-input"
            type="text"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Evening Instrumentals"
            maxLength={60}
            className="w-full h-10 px-3 rounded-lg text-sm bg-white/80 dark:bg-white/[0.05] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 border border-slate-900/12 dark:border-white/12 focus:outline-none focus:ring-2 focus:ring-blue-500/50"
          />
        </div>

        <div className="flex items-center justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" disabled={!trimmed}>
            {confirmLabel}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
