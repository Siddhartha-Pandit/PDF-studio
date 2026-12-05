import { useState, type ReactNode } from 'react';
import type { AppMode } from '@shared/domain';
import {
  Badge,
  Divider,
  EmptyState,
  Input,
  PropertyRow,
  Select,
  Slider,
  Switch,
} from '@renderer/design-system';

export interface IPropertiesPanelProps {
  readonly mode: AppMode;
  readonly activeToolLabel: string | null;
  readonly selectedText: string | null;
  readonly currentPage: number;
  readonly pageTitle: string;
  readonly editInspectorSlot?: ReactNode;
  readonly onRecordEdit?: (label: string, apply: () => void, revert: () => void) => void;
}

export function PropertiesPanel({
  mode,
  activeToolLabel,
  selectedText,
  currentPage,
  pageTitle,
  editInspectorSlot,
  onRecordEdit,
}: IPropertiesPanelProps): JSX.Element {
  const [fontFamily, setFontFamily] = useState('Inter');
  const [fontSize, setFontSize] = useState('14');
  const [opacity, setOpacity] = useState([100]);
  const [lockAspect, setLockAspect] = useState(true);

  const changeFontFamily = (next: string): void => {
    const prev = fontFamily;
    if (onRecordEdit) {
      onRecordEdit(
        `Font family -> ${next}`,
        () => setFontFamily(next),
        () => setFontFamily(prev),
      );
      return;
    }
    setFontFamily(next);
  };

  const changeLockAspect = (next: boolean): void => {
    const prev = lockAspect;
    if (onRecordEdit) {
      onRecordEdit(
        `Lock aspect -> ${next ? 'On' : 'Off'}`,
        () => setLockAspect(next),
        () => setLockAspect(prev),
      );
      return;
    }
    setLockAspect(next);
  };

  return (
    <div className="space-y-3 p-3">
      <div className="rounded-control border border-default bg-surface p-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-primary">Selection Context</span>
          <Badge variant={mode === 'edit' ? 'accent' : 'neutral'}>
            {mode === 'edit' ? 'Edit Mode' : 'Read Only'}
          </Badge>
        </div>
        <p className="mt-1 truncate text-xs text-muted">
          Page {currentPage}: {pageTitle}
        </p>
        {activeToolLabel ? (
          <p className="mt-1 text-xs font-medium text-primary">Tool: {activeToolLabel}</p>
        ) : null}
      </div>

      {mode === 'edit' && editInspectorSlot ? (
        <div className="rounded-control border border-accent bg-surface p-2.5">
          {editInspectorSlot}
        </div>
      ) : null}

      {selectedText ? (
        <div className="rounded-control border border-default bg-surface p-2.5 text-xs text-secondary">
          <p className="mb-1 font-semibold text-primary">Selected Text</p>
          <p className="line-clamp-3">"{selectedText}"</p>
        </div>
      ) : (
        <EmptyState
          title="No object selected"
          description="Select text or choose an annotation/edit tool to inspect properties."
          className="py-5"
        />
      )}

      <Divider />

      <div className="space-y-1">
        <PropertyRow
          label="Font Family"
          control={
            <Select value={fontFamily} onValueChange={changeFontFamily} disabled={mode === 'read'}>
              <Select.Trigger aria-label="Font Family" size="sm" className="w-28">
                <Select.Value />
              </Select.Trigger>
              <Select.Content>
                <Select.Item value="Inter">Inter</Select.Item>
                <Select.Item value="Times">Times</Select.Item>
                <Select.Item value="Courier">Courier</Select.Item>
              </Select.Content>
            </Select>
          }
        />
        <PropertyRow
          label="Font Size (pt)"
          control={
            <Input
              aria-label="Font Size"
              size="sm"
              className="w-20 text-right"
              disabled={mode === 'read'}
              value={fontSize}
              onChange={(e) => setFontSize(e.target.value)}
            />
          }
        />
        <PropertyRow
          label={`Opacity (${opacity[0] ?? 100}%)`}
          control={
            <Slider
              value={opacity}
              onValueChange={setOpacity}
              max={100}
              thumbLabel="Opacity"
              className="w-28"
            />
          }
        />
        <PropertyRow
          label="Lock Aspect Ratio"
          control={
            <Switch
              size="sm"
              checked={lockAspect}
              disabled={mode === 'read'}
              aria-label="Lock Aspect Ratio"
              onCheckedChange={changeLockAspect}
            />
          }
        />
      </div>
    </div>
  );
}
