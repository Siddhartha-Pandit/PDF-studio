import { useEffect, useState } from 'react';
import type { AppMode, IToolDefinition, IToolRegistry } from '@shared/domain';
import {
  Badge,
  Dialog,
  EmptyState,
  Kbd,
  ListItem,
  SearchField,
} from '@renderer/design-system';
import { renderToolIcon } from '@renderer/lib';

export interface ICommandPaletteProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly registry: IToolRegistry;
  readonly currentMode?: AppMode;
}

/**
 * Ctrl+K Command Palette driven entirely by ToolRegistry (Prompt 1 & CLAUDE.md section 4).
 */
export function CommandPalette({
  open,
  onOpenChange,
  registry,
  currentMode = 'read',
}: ICommandPaletteProps): JSX.Element {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActiveIndex(0);
    }
  }, [open]);

  const q = query.trim().toLowerCase();
  const matches = registry
    .getAll()
    .filter(
      (tool) =>
        !q ||
        tool.label.toLowerCase().includes(q) ||
        tool.category.toLowerCase().includes(q) ||
        (tool.description?.toLowerCase().includes(q) ?? false),
    );

  const runTool = (tool: IToolDefinition): void => {
    onOpenChange(false);
    void tool.run();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <Dialog.Content size="md" showCloseButton={false} className="top-[22%] translate-y-0 p-3">
        <Dialog.Header className="sr-only">
          <Dialog.Title>Command Palette</Dialog.Title>
          <Dialog.Description>Search and execute any PDF Studio tool.</Dialog.Description>
        </Dialog.Header>

        <SearchField
          autoFocus
          value={query}
          onValueChange={(value) => {
            setQuery(value);
            setActiveIndex(0);
          }}
          placeholder="Type a command or tool name..."
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault();
              setActiveIndex((idx) => Math.min(matches.length - 1, idx + 1));
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              setActiveIndex((idx) => Math.max(0, idx - 1));
            } else if (e.key === 'Enter' && matches[activeIndex]) {
              e.preventDefault();
              runTool(matches[activeIndex]);
            }
          }}
        />

        <div className="mt-2 max-h-80 space-y-1 overflow-y-auto">
          {matches.length === 0 ? (
            <EmptyState title="No matching commands" description="Try another keyword." />
          ) : (
            matches.map((tool, index) => (
              <ListItem
                key={tool.id}
                title={tool.label}
                subtitle={tool.description}
                selected={index === activeIndex}
                leading={renderToolIcon(tool.icon, 16)}
                trailing={
                  <div className="flex items-center gap-1.5">
                    {tool.mode === 'edit' && currentMode === 'read' ? (
                      <Badge variant="outline">Requires Edit</Badge>
                    ) : null}
                    <Badge variant="neutral">{tool.category}</Badge>
                    {tool.shortcut ? <Kbd>{tool.shortcut}</Kbd> : null}
                  </div>
                }
                onClick={() => runTool(tool)}
              />
            ))
          )}
        </div>
      </Dialog.Content>
    </Dialog>
  );
}
