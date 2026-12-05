import { Upload } from 'lucide-react';
import {
  forwardRef,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type HTMLAttributes,
} from 'react';
import { Button } from '@renderer/design-system/primitives';
import { cn, t } from '@renderer/lib';

export interface IFileDropZoneProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onDrop'> {
  readonly accept?: string;
  readonly multiple?: boolean;
  readonly disabled?: boolean;
  readonly title?: string;
  readonly hint?: string;
  readonly onFilesSelected: (files: File[]) => void;
}

export const FileDropZone = forwardRef<HTMLDivElement, IFileDropZoneProps>(function FileDropZone(
  {
    className,
    accept = '.pdf,application/pdf',
    multiple = false,
    disabled = false,
    title,
    hint,
    onFilesSelected,
    ...props
  },
  ref,
) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  const emitFiles = (list: FileList | null): void => {
    if (!list || list.length === 0 || disabled) {
      return;
    }
    onFilesSelected(Array.from(list));
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>): void => {
    event.preventDefault();
    if (!disabled) {
      setIsDragging(true);
    }
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>): void => {
    event.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>): void => {
    event.preventDefault();
    setIsDragging(false);
    emitFiles(event.dataTransfer.files);
  };

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>): void => {
    emitFiles(event.target.files);
    event.target.value = '';
  };

  return (
    <div
      ref={ref}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      aria-disabled={disabled}
      className={cn(
        'flex flex-col items-center justify-center gap-3 rounded-panel border-2 border-dashed px-6 py-8 text-center transition-colors',
        isDragging ? 'border-accent bg-accent-subtle' : 'border-default bg-surface',
        disabled ? 'pointer-events-none opacity-50' : '',
        className,
      )}
      {...props}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={disabled}
        onChange={handleInputChange}
        className="sr-only"
        tabIndex={-1}
      />
      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-panel text-secondary">
        <Upload size={18} aria-hidden="true" />
      </div>
      <div>
        <p className="text-sm font-medium text-primary">
          {title ?? t('common.dropFilesHere')}
        </p>
        {hint ? <p className="mt-0.5 text-xs text-muted">{hint}</p> : null}
      </div>
      <Button
        variant="secondary"
        size="sm"
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
      >
        {t('common.browseFiles')}
      </Button>
    </div>
  );
});
