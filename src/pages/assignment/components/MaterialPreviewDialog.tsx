/**
 * Previews a lecture material in place: PDFs, images and videos open in a
 * dialog with a download button; any other file type is downloaded straight
 * away, since the browser can't show it anyway.
 */
import { useState } from 'react';
import { Download, Loader2, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog';

export type MaterialKind = 'pdf' | 'image' | 'video' | 'other';

export interface PreviewMaterial {
  title?: string;
  fileUrl: string;
  fileName?: string;
}

const IMAGE_EXTS = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'bmp'];
const VIDEO_EXTS = ['mp4', 'webm', 'mov', 'ogg', 'm4v'];

/** The extension of a file name or URL, ignoring any query string or hash. */
const extensionOf = (nameOrUrl = '') =>
  nameOrUrl.split(/[?#]/)[0].split('.').pop()?.toLowerCase() || '';

export const materialKind = (material: PreviewMaterial): MaterialKind => {
  const ext = extensionOf(material.fileName || material.fileUrl);
  if (ext === 'pdf') return 'pdf';
  if (IMAGE_EXTS.includes(ext)) return 'image';
  if (VIDEO_EXTS.includes(ext)) return 'video';
  return 'other';
};

/**
 * Saves the file under its own name. Files live on another origin, where the
 * `download` attribute is ignored, so it is fetched as a blob first; if the
 * storage refuses that (CORS), the file is opened in a new tab instead.
 */
export const downloadMaterial = async (material: PreviewMaterial) => {
  const fileName =
    material.fileName ||
    material.title ||
    material.fileUrl.split(/[?#]/)[0].split('/').pop() ||
    'download';
  try {
    const res = await fetch(material.fileUrl);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blobUrl = URL.createObjectURL(await res.blob());
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
  } catch {
    window.open(material.fileUrl, '_blank', 'noopener,noreferrer');
  }
};

export default function MaterialPreviewDialog({
  material,
  onClose
}: {
  material: PreviewMaterial | null;
  onClose: () => void;
}) {
  const [downloading, setDownloading] = useState(false);
  const kind = material ? materialKind(material) : 'other';
  const label = material?.title || material?.fileName || 'Material';

  const handleDownload = async () => {
    if (!material) return;
    setDownloading(true);
    try {
      await downloadMaterial(material);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Dialog open={!!material} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="z-[9999] flex h-[90vh] w-[calc(100vw-2rem)] max-w-5xl flex-col gap-3 p-4 sm:p-5">
        <DialogHeader className="shrink-0">
          <div className="flex min-w-0 items-center gap-3">
            <div className="min-w-0 flex-1">
              <DialogTitle className="truncate text-base font-semibold text-black" title={label}>
                {label}
              </DialogTitle>
              {material?.fileName && material.fileName !== label && (
                <DialogDescription className="truncate text-xs text-black" title={material.fileName}>
                  {material.fileName}
                </DialogDescription>
              )}
            </div>
            <Button
              size="sm"
              onClick={handleDownload}
              disabled={downloading}
              className="h-8 shrink-0 bg-watney text-xs text-white hover:bg-watney/90"
            >
              {downloading ? (
                <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
              ) : (
                <Download className="mr-1.5 h-3.5 w-3.5" />
              )}
              Download
            </Button>
            {/* The shared dialog hides its own close icon, so the preview has one. */}
            <Button
              size="icon"
              variant="outline"
              onClick={onClose}
              title="Close"
              aria-label="Close preview"
              className="h-8 w-8 shrink-0"
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </DialogHeader>

        <div className="flex min-h-0 flex-1 items-center justify-center overflow-hidden rounded-md border border-gray-200 bg-black/5">
          {material && kind === 'pdf' && (
            // `toolbar=0` hides the browser's PDF toolbar (Chrome/Edge viewer).
            <iframe
              key={material.fileUrl}
              src={`${material.fileUrl}#toolbar=0&navpanes=0&scrollbar=1`}
              title={label}
              className="h-full w-full bg-white"
            />
          )}
          {material && kind === 'image' && (
            <img
              src={material.fileUrl}
              alt={label}
              className="max-h-full max-w-full object-contain"
            />
          )}
          {material && kind === 'video' && (
            <video
              key={material.fileUrl}
              src={material.fileUrl}
              controls
              autoPlay
              className="max-h-full max-w-full bg-black"
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
