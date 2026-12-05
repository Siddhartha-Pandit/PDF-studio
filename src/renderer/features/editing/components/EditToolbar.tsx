import type { IToolDefinition } from '@shared/domain';
import { Badge, Button, Divider, Toolbar, Tooltip } from '@renderer/design-system';
import { renderToolIcon, t } from '@renderer/lib';

export interface IEditToolbarProps {
  readonly tools: readonly IToolDefinition[];
  readonly activeToolId: string | null;
  readonly onRunTool: (tool: IToolDefinition) => void;
}

/**
 * Edit toolbar generated directly from the ToolDefinition registry (Prompt 1).
 */
export function EditToolbar({
  tools,
  activeToolId,
  onRunTool,
}: IEditToolbarProps): JSX.Element {
  return (
    <Toolbar label="Edit mode tools" className="overflow-x-auto bg-panel">
      <Toolbar.Group label="Editing status">
        <Badge variant="accent">{t('app.mode.editingBadge')}</Badge>
      </Toolbar.Group>
      <Divider orientation="vertical" className="h-5" />
      <Toolbar.Group label="Edit tools">
        {tools.map((tool) => {
          const isActive = activeToolId === tool.id;
          return (
            <Tooltip key={tool.id} content={tool.description ?? tool.label}>
              <Button
                size="sm"
                variant={isActive ? 'subtle' : 'ghost'}
                leadingIcon={renderToolIcon(tool.icon, 14)}
                onClick={() => onRunTool(tool)}
              >
                {tool.label}
              </Button>
            </Tooltip>
          );
        })}
      </Toolbar.Group>
    </Toolbar>
  );
}
