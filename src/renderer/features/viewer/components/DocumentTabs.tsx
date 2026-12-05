import { FileText, X } from 'lucide-react';
import { useState, type DragEvent } from 'react';
import type { IDocumentTab } from '@shared/domain';
import { Button, IconButton } from '@renderer/design-system';
import { cn, t } from '@renderer/lib';

export interface IDocumentTabsProps {
  readonly tabs: readonly IDocumentTab[];
  readonly activeTabId: string | null;
  readonly onSelectTab: (id: string) => void;
  readonly onCloseTab: (id: string) => void;
  readonly onReorderTabs: (fromId: string, toId: string) => void;
}

export function DocumentTabs({
  tabs,
  activeTabId,
  onSelectTab,
  onCloseTab,
  onReorderTabs,
}: IDocumentTabsProps): JSX.Element {
  const [draggingId, setDraggingId] = useState<string | null>(null);

  const handleDragStart = (id: string) => (event: DragEvent<HTMLDivElement>): void => {
    setDraggingId(id);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', id);
  };

  const handleDrop = (targetId: string) => (event: DragEvent<HTMLDivElement>): void => {
    event.preventDefault();
    const sourceId = draggingId ?? event.dataTransfer.getData('text/plain');
    if (sourceId && sourceId !== targetId) {
      onReorderTabs(sourceId, targetId);
    }
    setDraggingId(null);
  };

  return (
    <div
      role="tablist"
      aria-label="Open documents"
      className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto px-1"
    >
      {tabs.map((tab) => {
        const isActive = tab.id === activeTabId;
        return (
          <div
            key={tab.id}
            draggable
            onDragStart={handleDragStart(tab.id)}
            onDragOver={(event) => event.preventDefault()}
            onDrop={handleDrop(tab.id)}
            onDragEnd={() => setDraggingId(null)}
            className={cn(
              'group flex max-w-[220px] shrink-0 items-center rounded-control border transition-colors',
              isActive
                ? 'border-strong bg-surface text-primary'
                : 'border-transparent bg-transparent text-secondary hover:bg-hover',
            )}
          >
            <Button
              role="tab"
              aria-selected={isActive}
              variant="ghost"
              size="sm"
              onClick={() => onSelectTab(tab.id)}
              leadingIcon={<FileText size={13} aria-hidden="true" />}
              className="h-7 max-w-[180px] truncate border-0 bg-transparent px-2 text-xs hover:bg-transparent"
            >
              <span className="truncate">
                {tab.title}
                {tab.dirty ? ' *' : ''}
              </span>
            </Button>
            <IconButton
              aria-label={`${t('common.close')} ${tab.title}`}
              size="sm"
              variant="ghost"
              onClick={() => onCloseTab(tab.id)}
              className="mr-0.5 h-5 w-5 text-muted hover:text-primary"
            >
              <X size={12} aria-hidden="true" />
            </IconButton>
          </div>
        );
      })}
    </div>
  );
}
