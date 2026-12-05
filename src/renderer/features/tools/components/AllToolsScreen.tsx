import { useState } from 'react';
import { TOOL_CATEGORIES, type IToolDefinition, type IToolRegistry } from '@shared/domain';
import { Badge, SearchField, ToolCard, ToolWorkspace } from '@renderer/design-system';
import { renderToolIcon } from '@renderer/lib';

export interface IAllToolsScreenProps {
  readonly registry: IToolRegistry;
  readonly onBack: () => void;
}

export function AllToolsScreen({
  registry,
  onBack,
}: IAllToolsScreenProps): JSX.Element {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const categories = registry.getCategories();

  const handleRun = (tool: IToolDefinition): void => {
    void tool.run();
  };

  return (
    <ToolWorkspace
      title="All Tools"
      subtitle="Generated dynamically from the ToolDefinition registry"
      onBack={onBack}
      actions={
        <div className="w-56">
          <SearchField
            value={query}
            onValueChange={setQuery}
            placeholder="Filter tools..."
            size="sm"
          />
        </div>
      }
    >
      <div className="space-y-6">
        {TOOL_CATEGORIES.map((category) => {
          const items = categories[category].filter(
            (tool) =>
              !q ||
              tool.label.toLowerCase().includes(q) ||
              (tool.description?.toLowerCase().includes(q) ?? false),
          );
          if (items.length === 0) return null;

          return (
            <section key={category} className="space-y-3">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold uppercase tracking-wide text-secondary">
                  {category}
                </h2>
                <Badge variant="neutral">{items.length}</Badge>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {items.map((tool) => (
                  <ToolCard
                    key={tool.id}
                    title={tool.label}
                    description={tool.description}
                    icon={renderToolIcon(tool.icon, 18)}
                    badge={tool.mode === 'edit' ? 'Edit' : undefined}
                    shortcut={tool.shortcut}
                    onClick={() => handleRun(tool)}
                  />
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </ToolWorkspace>
  );
}
