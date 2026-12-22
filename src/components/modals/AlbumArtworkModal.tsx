import React, { useEffect, useRef, useState } from 'react';
import { ImagePlus, RotateCcw } from 'lucide-react';
import { useAidem } from '../../context/AidemContext';
import type { AlbumSummary } from '../../types/media';
import { ACCEPTED_ARTWORK_MIME_TYPES, validateArtworkFile } from '../../utils/library';
import { Artwork } from '../ui/Artwork';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

interface AlbumArtworkModalProps {
  open: boolean;
  album: AlbumSummary;
  onClose: () => void;
}

export function AlbumArtworkModal({ open, album, onClose }: AlbumArtworkModalProps) {
  const {
    getAlbumArtworkUrl,
    setAlbumArtwork,
    clearAlbumArtwork,
    artworkStorageLabel,
  } = useAidem();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const existingCustomUrl = getAlbumArtworkUrl(album.id);

  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [selectedMeta, setSelectedMeta] = useState<{ mimeType: string; fileName: string } | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setPreviewDataUrl(null);
    setSelectedMeta(null);
    setError(null);
    setSaving(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }, [open, album.id]);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const validation = validateArtworkFile(file);
    if (!validation.valid) {
      setError(validation.error ?? 'Unsupported image file.');
      setPreviewDataUrl(null);
      setSelectedMeta(null);
      return;
    }

    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPreviewDataUrl(reader.result);
        setSelectedMeta({
          mimeType: file.type || 'image/png',
          fileName: file.name,
        });
      } else {
        setError('Could not read the selected image.');
      }
    };
    reader.onerror = () => {
      setError('Failed to read the selected image file.');
    };
    reader.readAsDataURL(file);
  };

  const handleApply = async () => {
    if (!previewDataUrl || !selectedMeta) return;
    setSaving(true);
    const ok = await setAlbumArtwork({
      albumId: album.id,
      dataUrl: previewDataUrl,
      mimeType: selectedMeta.mimeType,
      fileName: selectedMeta.fileName,
      updatedAt: new Date().toISOString(),
    });
    setSaving(false);
    if (ok) onClose();
  };

  const handleRevert = async () => {
    setSaving(true);
    const ok = await clearAlbumArtwork(album.id);
    setSaving(false);
    if (ok) onClose();
  };

  const activePreviewUrl = previewDataUrl ?? existingCustomUrl;

  return (
    <Modal
      open={open}
      title="Album Artwork"
      description={`${album.title} · ${album.artist}`}
      onClose={onClose}
      maxWidthClass="max-w-md"
    >
      <div className="space-y-5">
        <div className="flex flex-col sm:flex-row items-center gap-5">
          <Artwork
            palette={album.artwork}
            imageUrl={activePreviewUrl}
            alt={`Cover preview for ${album.title}`}
            rounded="xl"
            className="w-32 shrink-0 shadow-md"
          />

          <div className="space-y-2.5 text-center sm:text-left min-w-0 flex-1">
            <p className="text-xs font-medium text-slate-700 dark:text-slate-200">
              {previewDataUrl
                ? `Ready to apply: ${selectedMeta?.fileName ?? 'Custom image'}`
                : existingCustomUrl
                ? 'Using custom album artwork'
                : album.artwork
                ? 'Using embedded album artwork'
                : 'Using default fallback artwork'}
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
              Supports PNG, JPEG, WebP, GIF, and AVIF up to 5 MB. {artworkStorageLabel}
            </p>

            <input
              ref={fileInputRef}
              type="file"
              accept={ACCEPTED_ARTWORK_MIME_TYPES.join(',')}
              onChange={handleFileChange}
              className="hidden"
            />
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <ImagePlus className="h-3.5 w-3.5" />
                <span>{existingCustomUrl || previewDataUrl ? 'Replace Image' : 'Choose Image'}</span>
              </Button>
              {existingCustomUrl && (
                <Button
                  variant="ghost"
                  size="sm"
                  disabled={saving}
                  onClick={() => void handleRevert()}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Revert</span>
                </Button>
              )}
            </div>
          </div>
        </div>

        {error && (
          <p className="text-xs text-rose-600 dark:text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-900/[0.07] dark:border-white/[0.07]">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="primary"
            disabled={!previewDataUrl || saving}
            onClick={() => void handleApply()}
          >
            Apply Artwork
          </Button>
        </div>
      </div>
    </Modal>
  );
}
