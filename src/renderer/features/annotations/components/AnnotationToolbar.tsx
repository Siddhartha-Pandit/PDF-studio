import type { AnnotationColorKey, IToolDefinition } from '@shared/domain';
import {
  ANNOTATION_COLORS,
  Button,
  ColorSwatch,
  Divider,
  Select,
  Toolbar,
  Tooltip,
} from '@renderer/design-system';
import { renderToolIcon } from '@renderer/lib';

export interface IAnnotationToolbarProps {
  readonly tools: readonly IToolDefinition[];
  readonly activeToolId: string | null;
  readonly activeColor: AnnotationColorKey;
  readonly activeStampLabel: string;
  readonly onSelectColor: (color: AnnotationColorKey) => void;
  readonly onSelectStampLabel: (label: string) => void;
  readonly onClearTool: () => void;
  readonly onRunTool: (tool: IToolDefinition) => void;
}

export function AnnotationToolbar({
  tools,
  activeToolId,
  activeColor,
  activeStampLabel,
  onSelectColor,
  onSelectStampLabel,
  onClearTool,
  onRunTool,
}: IAnnotationToolbarProps): JSX.Element {
  return (
    <Toolbar label="Read mode annotation tools" className="overflow-x-auto bg-panel">
      <Toolbar.Group label="Annotation color">
        {ANNOTATION_COLORS.map((swatch) => (
          <ColorSwatch
            key={swatch.id}
            size="sm"
            color={swatch.hex}
            label={`Active color ${swatch.id}`}
            selected={activeColor === swatch.id}
            onClick={() => onSelectColor(swatch.id)}
          />
        ))}
      </Toolbar.Group>

      <Divider orientation="vertical" className="h-5" />

      <Toolbar.Group label="Annotations">
        {tools.map((tool) => {
          const toolKey = tool.id.replace('annotate.', '');
          const normalizedKey = toolKey === 'shapes' ? 'shape' : toolKey === 'stamps' ? 'stamp' : toolKey;
          const isActive = activeToolId === normalizedKey;
          return (
            <Tooltip key={tool.id} content={tool.description ?? tool.label}>
              <Button
                size="sm"
                variant={isActive ? 'subtle' : 'ghost'}
                leadingIcon={renderToolIcon(tool.icon, 14)}
                onClick={() => (isActive ? onClearTool() : onRunTool(tool))}
              >
                {tool.label}
              </Button>
            </Tooltip>
          );
        })}
      </Toolbar.Group>

      {activeToolId === 'stamp' ? (
        <>
          <Divider orientation="vertical" className="h-5" />
          <Select value={activeStampLabel} onValueChange={onSelectStampLabel}>
            <Select.Trigger aria-label="Stamp preset" size="sm" className="w-36">
              <Select.Value />
            </Select.Trigger>
            <Select.Content>
              <Select.Item value="APPROVED">APPROVED</Select.Item>
              <Select.Item value="CONFIDENTIAL">CONFIDENTIAL</Select.Item>
              <Select.Item value="DRAFT">DRAFT</Select.Item>
              <Select.Item value="REVIEWED">REVIEWED</Select.Item>
            </Select.Content>
          </Select>
        </>
      ) : null}
    </Toolbar>
  );
}
