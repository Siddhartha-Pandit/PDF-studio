import type { IToolDefinition } from '@shared/domain';
import { Button, Toolbar, Tooltip } from '@renderer/design-system';
import { renderToolIcon } from '@renderer/lib';

export interface IAnnotationToolbarProps {
  readonly tools: readonly IToolDefinition[];
  readonly activeToolId: string | null;
  readonly onRunTool: (tool: IToolDefinition) => void;
}

export function AnnotationToolbar({
  tools,
  activeToolId,
  onRunTool,
}: IAnnotationToolbarProps): JSX.Element {
  return (
    <Toolbar label="Read mode annotation tools" className="overflow-x-auto bg-panel">
      <Toolbar.Group label="Annotations">
        {tools.map((tool) => {
          const isActive = activeToolId === tool.id.replace('annotate.', '');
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
