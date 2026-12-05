import { Download, Highlighter, Tag, Trash2 } from 'lucide-react';
import {
  ANNOTATION_COLORS,
  ANNOTATION_COLOR_MAP,
  Badge,
  Button,
  ColorSwatch,
  EmptyState,
  IconButton,
  Input,
  Panel,
} from '@renderer/design-system';
import { useAnnotationStore } from '../store';

export interface IAnnotationsSidebarPanelProps {
  readonly documentId: string | null;
  readonly onJumpToPage: (pageNumber: number) => void;
  readonly onOpenExport: () => void;
}

export function AnnotationsSidebarPanel({
  documentId,
  onJumpToPage,
  onOpenExport,
}: IAnnotationsSidebarPanelProps): JSX.Element {
  const {
    annotations,
    selectedAnnotationId,
    tagFilter,
    colorFilter,
    setSelectedAnnotationId,
    setTagFilter,
    setColorFilter,
    updateTag,
    removeAnnotation,
  } = useAnnotationStore();

  const baseList = documentId
    ? annotations.filter((item) => item.documentId === documentId)
    : annotations;

  const filtered = baseList.filter((item) => {
    if (colorFilter !== 'all' && item.color !== colorFilter) return false;
    if (tagFilter.trim() && !(item.tag ?? '').toLowerCase().includes(tagFilter.trim().toLowerCase())) {
      return false;
    }
    return true;
  });

  return (
    <>
      <Panel.Header
        title="Annotations"
        subtitle={`${filtered.length} of ${baseList.length}`}
        actions={
          <Button
            size="sm"
            variant="secondary"
            leadingIcon={<Download size={13} />}
            onClick={onOpenExport}
          >
            Export
          </Button>
        }
      />

      <div className="space-y-2 border-b border-default p-2.5">
        <div className="flex items-center gap-1.5">
          <Button
            size="sm"
            variant={colorFilter === 'all' ? 'subtle' : 'ghost'}
            onClick={() => setColorFilter('all')}
            className="h-6 px-2 text-xs"
          >
            All
          </Button>
          {ANNOTATION_COLORS.map((swatch) => (
            <ColorSwatch
              key={swatch.id}
              size="sm"
              color={swatch.hex}
              label={`Filter ${swatch.id}`}
              selected={colorFilter === swatch.id}
              onClick={() =>
                setColorFilter(colorFilter === swatch.id ? 'all' : swatch.id)
              }
            />
          ))}
        </div>

        <Input
          size="sm"
          aria-label="Filter by tag"
          placeholder="Filter by tag..."
          value={tagFilter}
          onChange={(e) => setTagFilter(e.target.value)}
        />
      </div>

      <div className="space-y-2 p-2.5">
        {filtered.length === 0 ? (
          <EmptyState
            icon={<Highlighter size={18} />}
            title="No annotations"
            description="Select text or choose an annotation tool from the Read toolbar."
          />
        ) : (
          filtered.map((item) => {
            const swatch = ANNOTATION_COLOR_MAP[item.color];
            const isSelected = item.id === selectedAnnotationId;
            return (
              <div
                key={item.id}
                onClick={() => setSelectedAnnotationId(item.id)}
                className={`rounded-control border p-2.5 text-sm transition-colors ${
                  isSelected
                    ? 'border-accent bg-accent-subtle'
                    : 'border-default bg-surface'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => onJumpToPage(item.pageNumber)}
                    className="h-6 px-1.5 text-xs"
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full border border-strong"
                      style={{ backgroundColor: swatch.hex }}
                      aria-hidden="true"
                    />
                    Page {item.pageNumber} • {item.type}
                  </Button>
                  <IconButton
                    aria-label="Delete annotation"
                    size="sm"
                    onClick={() => removeAnnotation(item.id)}
                  >
                    <Trash2 size={13} />
                  </IconButton>
                </div>

                <p className="mt-1.5 text-xs font-medium text-primary">"{item.quote}"</p>
                {item.comment ? (
                  <p className="mt-1 text-xs text-secondary">{item.comment}</p>
                ) : null}

                <div className="mt-2 flex items-center gap-1.5">
                  <Tag size={12} className="shrink-0 text-muted" aria-hidden="true" />
                  <Input
                    size="sm"
                    aria-label={`Tag for ${item.id}`}
                    placeholder="Add tag..."
                    value={item.tag ?? ''}
                    onChange={(e) => updateTag(item.id, e.target.value)}
                    className="h-6 px-1.5 text-xs"
                  />
                  {item.tag ? <Badge variant="neutral">{item.tag}</Badge> : null}
                </div>
              </div>
            );
          })
        )}
      </div>
    </>
  );
}
