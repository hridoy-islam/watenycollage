import { useState } from 'react';
import { Paperclip } from 'lucide-react';
import { cn } from '@/lib/utils';
import MaterialPreviewDialog, {
  downloadMaterial,
  materialKind
} from './MaterialPreviewDialog';

/** Display name for an uploaded file: decoded, without the upload timestamp prefix. */
export const documentNameOf = (url: string, index = 0) => {
  try {
    return (
      decodeURIComponent(url.split('?')[0].split('/').pop() || '').replace(
        /^\d{10,}-/,
        ''
      ) || `Document ${index + 1}`
    );
  } catch {
    return `Document ${index + 1}`;
  }
};

/**
 * A document name that opens a preview dialog when clicked (PDFs, images and
 * video), with a download button inside. File types a browser cannot render
 * are downloaded straight away instead.
 */
export default function DocumentLink({
  url,
  index = 0,
  className,
  withIcon = false
}: {
  url: string;
  index?: number;
  className?: string;
  withIcon?: boolean;
}) {
  const name = documentNameOf(url, index);
  const material = { title: name, fileName: name, fileUrl: url };
  const [open, setOpen] = useState(false);

  const handleClick = () => {
    if (materialKind(material) === 'other') downloadMaterial(material);
    else setOpen(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        title={name}
        className={cn('inline-flex max-w-full items-center gap-1.5 text-left', className)}
      >
        {withIcon && <Paperclip className="h-3.5 w-3.5 shrink-0" />}
        <span className="truncate">{name}</span>
      </button>
      <MaterialPreviewDialog
        material={open ? material : null}
        onClose={() => setOpen(false)}
      />
    </>
  );
}
