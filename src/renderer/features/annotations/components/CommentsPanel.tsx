import { CheckCircle2, MessageSquare, Radio, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { AnnotationReviewStatus } from '@shared/domain';
import { Badge, Button, EmptyState, Input, Switch, Textarea } from '@renderer/design-system';
import { BroadcastReviewSyncProvider } from '../reviewSync';
import { useAnnotationStore } from '../store';

export interface ICommentsPanelProps {
  readonly documentId: string | null;
  readonly currentPage: number;
  readonly onJumpToPage?: (pageNumber: number) => void;
  readonly onMarkDirty?: () => void;
}

export function CommentsPanel({
  documentId,
  currentPage,
  onJumpToPage,
  onMarkDirty,
}: ICommentsPanelProps): JSX.Element {
  const {
    annotations,
    activeColor,
    addAnnotation,
    addReply,
    toggleResolved,
    mergeRemoteAnnotations,
  } = useAnnotationStore();
  const [draft, setDraft] = useState('');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [statusFilter, setStatusFilter] = useState<'all' | AnnotationReviewStatus>('all');
  const [liveSync, setLiveSync] = useState(false);
  const syncProviderRef = useRef<BroadcastReviewSyncProvider | null>(null);

  const docItems = useMemo(
    () => (documentId ? annotations.filter((ann) => ann.documentId === documentId) : annotations),
    [annotations, documentId],
  );

  const items = useMemo(() => {
    if (statusFilter === 'all') return docItems;
    return docItems.filter((ann) => (ann.status ?? 'open') === statusFilter);
  }, [docItems, statusFilter]);

  useEffect(() => {
    if (!liveSync || !documentId) {
      syncProviderRef.current?.disconnect();
      syncProviderRef.current = null;
      return;
    }
    const provider = new BroadcastReviewSyncProvider();
    syncProviderRef.current = provider;
    provider.connect(documentId, (remote) => {
      mergeRemoteAnnotations(documentId, remote);
    });
    return () => {
      provider.disconnect();
      syncProviderRef.current = null;
    };
  }, [documentId, liveSync, mergeRemoteAnnotations]);

  useEffect(() => {
    if (liveSync && documentId && syncProviderRef.current) {
      syncProviderRef.current.publish(documentId, docItems);
    }
  }, [docItems, documentId, liveSync]);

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
      status: 'open',
      rects: [{ x: 72, y: 700, width: 26, height: 26 }],
    });
    onMarkDirty?.();
    setDraft('');
  };

  const handleReply = (annotationId: string): void => {
    const text = (replyDrafts[annotationId] ?? '').trim();
    if (!text) return;
    addReply(annotationId, 'You', text);
    onMarkDirty?.();
    setReplyDrafts((prev) => ({ ...prev, [annotationId]: '' }));
  };

  return (
    <div className="flex h-full flex-col gap-3 p-3">
      <div className="flex items-center justify-between rounded-control border border-default bg-panel px-2.5 py-1.5 text-xs">
        <span className="inline-flex items-center gap-1.5 font-medium text-primary">
          <Radio size={13} className={liveSync ? 'text-accent' : 'text-muted'} />
          Live Review Sync
        </span>
        <Switch
          size="sm"
          aria-label="Toggle Live Review Sync"
          checked={liveSync}
          onCheckedChange={setLiveSync}
        />
      </div>

      <div className="flex items-center gap-1">
        {(['all', 'open', 'resolved'] as const).map((filter) => (
          <Button
            key={filter}
            size="sm"
            variant={statusFilter === filter ? 'subtle' : 'ghost'}
            onClick={() => setStatusFilter(filter)}
            className="flex-1 capitalize"
          >
            {filter}
          </Button>
        ))}
      </div>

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
          items.map((item) => {
            const isResolved = item.status === 'resolved';
            const replies = item.replies ?? [];
            return (
              <div
                key={item.id}
                className="space-y-2 rounded-control border border-default bg-surface p-2.5 text-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onJumpToPage?.(item.pageNumber)}
                    className="truncate text-left font-semibold text-primary hover:text-accent"
                  >
                    {item.author}
                  </button>
                  <div className="flex items-center gap-1">
                    <Badge variant={isResolved ? 'subtle' : 'accent'}>
                      {isResolved ? 'Resolved' : 'Open'}
                    </Badge>
                    <Badge variant="neutral">p.{item.pageNumber}</Badge>
                  </div>
                </div>

                <p className="text-xs text-secondary">{item.comment || item.quote}</p>
                <p className="text-xs text-muted">{item.createdAt}</p>

                {replies.length > 0 ? (
                  <div className="space-y-1.5 border-l-2 border-default pl-2.5">
                    {replies.map((reply) => (
                      <div key={reply.id} className="rounded-xs bg-panel px-2 py-1 text-xs">
                        <div className="flex items-center justify-between text-muted">
                          <span className="font-medium text-primary">{reply.author}</span>
                          <span>{reply.createdAt}</span>
                        </div>
                        <p className="mt-0.5 text-secondary">{reply.text}</p>
                      </div>
                    ))}
                  </div>
                ) : null}

                <div className="flex items-center gap-1.5 pt-1">
                  <Input
                    size="sm"
                    className="flex-1"
                    aria-label={`Reply to ${item.author}`}
                    placeholder="Reply..."
                    value={replyDrafts[item.id] ?? ''}
                    onChange={(e) =>
                      setReplyDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleReply(item.id);
                    }}
                  />
                  <Button size="sm" variant="secondary" onClick={() => handleReply(item.id)}>
                    Reply
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={isResolved ? `Reopen thread ${item.id}` : `Resolve thread ${item.id}`}
                    onClick={() => {
                      toggleResolved(item.id);
                      onMarkDirty?.();
                    }}
                  >
                    {isResolved ? <RotateCcw size={13} /> : <CheckCircle2 size={13} />}
                  </Button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
