import { useEffect, useRef, useState } from 'react';
import { Skeleton } from '@renderer/design-system';
import { cn } from '@renderer/lib';
import { pdfjsEngine } from '../pdfjsEngine';

export interface IPdfThumbnailItemProps {
  readonly sessionId: string;
  readonly pageNumber: number;
  readonly selected: boolean;
  readonly onSelect: (pageNumber: number) => void;
}

export function PdfThumbnailItem({
  sessionId,
  pageNumber,
  selected,
  onSelect,
}: IPdfThumbnailItemProps): JSX.Element {
  const containerRef = useRef<HTMLButtonElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setVisible(true);
        }
      },
      { rootMargin: '150px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!visible || !canvasRef.current) return;
    void pdfjsEngine.renderPageToCanvas(sessionId, pageNumber, 0.22, canvasRef.current);
  }, [visible, sessionId, pageNumber]);

  return (
    <button
      ref={containerRef}
      type="button"
      onClick={() => onSelect(pageNumber)}
      aria-current={selected ? 'page' : undefined}
      className={cn(
        'flex w-full flex-col items-center gap-1.5 rounded-control border p-2 text-xs transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus',
        selected
          ? 'border-accent bg-accent-subtle text-primary'
          : 'border-default bg-surface text-secondary hover:bg-hover',
      )}
    >
      <div className="flex h-36 w-28 items-center justify-center overflow-hidden rounded-control border border-default bg-page">
        {visible ? (
          <canvas ref={canvasRef} className="max-h-full max-w-full" />
        ) : (
          <Skeleton variant="rect" className="h-full w-full" />
        )}
      </div>
      <span className="font-medium">Page {pageNumber}</span>
    </button>
  );
}
