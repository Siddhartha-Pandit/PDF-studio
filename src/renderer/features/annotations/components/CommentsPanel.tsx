import { MessageSquare } from 'lucide-react';
import { useState } from 'react';
import { Badge, Button, EmptyState, Textarea } from '@renderer/design-system';
import { useAnnotationStore } from '../store';

export interface ICommentsPanelProps {
  readonly documentId: string | null;
  readonly currentPage: number;
}

export function CommentsPanel({
  documentId,
  currentPage,
}: ICommentsPanelProps): JSX.Element {
  const { annotations, activeColor, addAnnotation } = useAnnotationStore();
  const [draft, setDraft] = useState('');

  const items = documentId
    ? annotations.filter((ann) => ann.documentId === documentId)
    : annotations;

  const handleSubmit = (): void => {
    const text = draft.trim();
    if (!text || !documentId) return;
    addAnnotation({
      documentId,
      pageNumber: currentPage,
      type: 'note',
      color: activeColor,
      quote: `Page ${currentPage} comment`,
      comment: text,
      author: 'You',
      rects: [{ x: 72, y: 700, width: 26, height: 26 }],
    });
    setDraft('');
  };

  return (
    <div className="flex h-full flex-col gap-3 p-3">
      <div className="space-y-2">
        <Textarea
          size="sm"
          aria-label="New comment"
          placeholder={`Add comment on page ${currentPage}...`}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <Button
          variant="primary"
          size="sm"
          disabled={!draft.trim() || !documentId}
          onClick={handleSubmit}
          className="w-full"
        >
          Post Comment
        </Button>
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto">
        {items.length === 0 ? (
          <EmptyState
            icon={<MessageSquare size={18} />}
            title="No comments"
            description="Comments attached to this PDF appear here."
          />
        ) : (
          items.map((item) => (
            <div
              key={item.id}
              className="rounded-control border border-default bg-surface p-2.5 text-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-primary">{item.author}</span>
                <Badge variant="neutral">p.{item.pageNumber}</Badge>
              </div>
              <p className="mt-1 text-xs text-secondary">
                {item.comment || item.quote}
              </p>
              <p className="mt-1 text-xs text-muted">{item.createdAt}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
