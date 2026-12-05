import {
  BookOpen,
  Copy,
  Languages,
  MessageSquarePlus,
  Sparkles,
  Strikethrough,
  Underline,
  X,
} from 'lucide-react';
import type { AnnotationColorKey, AnnotationType } from '@shared/domain';
import {
  ANNOTATION_COLORS,
  Button,
  ColorSwatch,
  Divider,
  IconButton,
  Tooltip,
} from '@renderer/design-system';

export interface ISelectionFloatingToolbarProps {
  readonly selectedText: string;
  readonly activeColor: AnnotationColorKey;
  readonly onHighlight: (color: AnnotationColorKey) => void;
  readonly onAnnotate: (type: AnnotationType) => void;
  readonly onCopy: () => void;
  readonly onDefine: () => void;
  readonly onTranslate: () => void;
  readonly onAskAi: () => void;
  readonly onDismiss: () => void;
}

export function SelectionFloatingToolbar({
  activeColor,
  onHighlight,
  onAnnotate,
  onCopy,
  onDefine,
  onTranslate,
  onAskAi,
  onDismiss,
}: ISelectionFloatingToolbarProps): JSX.Element {
  return (
    <div
      role="toolbar"
      aria-label="Text selection actions"
      className="flex flex-wrap items-center gap-1.5 rounded-panel border border-default bg-surface px-2.5 py-1.5 shadow-elevated"
    >
      <div className="flex items-center gap-1">
        {ANNOTATION_COLORS.map((swatch) => (
          <ColorSwatch
            key={swatch.id}
            size="sm"
            color={swatch.hex}
            label={`Highlight ${swatch.id}`}
            selected={activeColor === swatch.id}
            onClick={() => onHighlight(swatch.id)}
          />
        ))}
      </div>

      <Divider orientation="vertical" className="h-5" />

      <Tooltip content="Underline">
        <IconButton aria-label="Underline" size="sm" onClick={() => onAnnotate('underline')}>
          <Underline size={14} />
        </IconButton>
      </Tooltip>
      <Tooltip content="Strikethrough">
        <IconButton
          aria-label="Strikethrough"
          size="sm"
          onClick={() => onAnnotate('strikethrough')}
        >
          <Strikethrough size={14} />
        </IconButton>
      </Tooltip>
      <Tooltip content="Add Note">
        <IconButton aria-label="Add Note" size="sm" onClick={() => onAnnotate('note')}>
          <MessageSquarePlus size={14} />
        </IconButton>
      </Tooltip>
      <Tooltip content="Copy">
        <IconButton aria-label="Copy" size="sm" onClick={onCopy}>
          <Copy size={14} />
        </IconButton>
      </Tooltip>

      <Divider orientation="vertical" className="h-5" />

      <Button size="sm" variant="ghost" leadingIcon={<BookOpen size={13} />} onClick={onDefine}>
        Define
      </Button>
      <Button
        size="sm"
        variant="ghost"
        leadingIcon={<Languages size={13} />}
        onClick={onTranslate}
      >
        Translate
      </Button>
      <Button size="sm" variant="subtle" leadingIcon={<Sparkles size={13} />} onClick={onAskAi}>
        Ask AI
      </Button>

      <IconButton aria-label="Dismiss selection toolbar" size="sm" onClick={onDismiss}>
        <X size={13} />
      </IconButton>
    </div>
  );
}
