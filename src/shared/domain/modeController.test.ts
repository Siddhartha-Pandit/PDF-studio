import { describe, expect, it, vi } from 'vitest';
import {
  ModeController,
  ShortcutRegistry,
  TOOL_CATEGORIES,
  ToolRegistry,
  ok,
  type ICommand,
} from './index';

function createMockCommand(mode: 'annotate' | 'edit', onExec?: () => void): ICommand {
  return {
    id: `cmd-${mode}`,
    type: `test.${mode}`,
    label: `Test ${mode}`,
    mode,
    execute: () => {
      onExec?.();
      return ok(undefined);
    },
    undo: () => ok(undefined),
    serialize: () => ({
      id: `cmd-${mode}`,
      type: `test.${mode}`,
      mode,
      payload: {},
      timestamp: 0,
    }),
  };
}

describe('ModeController', () => {
  it('defaults to read mode and rejects edit commands', async () => {
    const controller = new ModeController();
    const execSpy = vi.fn();
    const editCmd = createMockCommand('edit', execSpy);
    const annotateCmd = createMockCommand('annotate', execSpy);

    expect(controller.getMode()).toBe('read');
    expect(controller.canExecute(editCmd)).toBe(false);
    expect(controller.canExecute(annotateCmd)).toBe(true);

    const rejected = await controller.executeCommand(editCmd);
    expect(rejected.ok).toBe(false);
    if (!rejected.ok) {
      expect(rejected.error.code).toBe('MODE_VIOLATION');
    }
    expect(execSpy).not.toHaveBeenCalled();

    const allowed = await controller.executeCommand(annotateCmd);
    expect(allowed.ok).toBe(true);
    expect(execSpy).toHaveBeenCalledTimes(1);
  });

  it('allows edit commands in edit mode and guards unsaved changes on exit', async () => {
    const controller = new ModeController();
    const listener = vi.fn();
    const unsub = controller.subscribe(listener);

    controller.enterEditMode();
    expect(controller.getMode()).toBe('edit');
    expect(listener).toHaveBeenCalledWith('edit');

    const editCmd = createMockCommand('edit');
    const result = await controller.executeCommand(editCmd);
    expect(result.ok).toBe(true);

    // Exiting with unsaved changes and no prompt handler fails cleanly
    const blocked = await controller.exitEditMode({ hasUnsavedChanges: true });
    expect(blocked.ok).toBe(false);
    expect(controller.getMode()).toBe('edit');

    // Canceling keeps edit mode
    const cancelled = await controller.exitEditMode({
      hasUnsavedChanges: true,
      onUnsavedChanges: async () => 'cancel',
    });
    expect(cancelled).toEqual(ok('edit'));

    // Saving returns to read mode
    const saved = await controller.exitEditMode({
      hasUnsavedChanges: true,
      onUnsavedChanges: async () => 'save',
    });
    expect(saved).toEqual(ok('read'));
    expect(controller.getMode()).toBe('read');

    unsub();
  });

  it('guards edit-mode tools in Read mode via assertCanRunTool', () => {
    const controller = new ModeController();
    const editTool = { mode: 'edit' as const, label: 'Edit Text' };
    const bothTool = { mode: 'both' as const, label: 'Highlight' };

    expect(controller.canRunTool(bothTool)).toBe(true);
    expect(controller.canRunTool(editTool)).toBe(false);

    const blocked = controller.assertCanRunTool(editTool);
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) {
      expect(blocked.error.code).toBe('MODE_VIOLATION');
    }

    controller.enterEditMode();
    expect(controller.canRunTool(editTool)).toBe(true);
    expect(controller.assertCanRunTool(editTool).ok).toBe(true);
  });
});

describe('ToolRegistry', () => {
  it('initializes with empty categories and supports register/unregister', () => {
    const registry = new ToolRegistry();
    const categories = registry.getCategories();

    for (const category of TOOL_CATEGORIES) {
      expect(categories[category]).toEqual([]);
    }
    expect(registry.getAll()).toEqual([]);

    const listener = vi.fn();
    registry.subscribe(listener);

    registry.register({
      id: 'highlight',
      label: 'Highlight',
      icon: 'Highlighter',
      category: 'annotate',
      mode: 'both',
      run: () => undefined,
    });

    expect(registry.getById('highlight')?.label).toBe('Highlight');
    expect(registry.getByCategory('annotate')).toHaveLength(1);
    expect(listener).toHaveBeenCalledTimes(1);

    expect(registry.unregister('highlight')).toBe(true);
    expect(registry.getByCategory('annotate')).toEqual([]);
  });
});

describe('ShortcutRegistry', () => {
  it('stores default shortcuts and supports customization and reset', () => {
    const registry = new ShortcutRegistry();
    expect(registry.get('mode.toggleEdit').currentCombo).toBe('Ctrl+E');
    expect(registry.get('commandPalette.open').currentCombo).toBe('Ctrl+K');

    registry.setBinding('mode.toggleEdit', 'Ctrl+Shift+E');
    expect(registry.get('mode.toggleEdit').currentCombo).toBe('Ctrl+Shift+E');

    registry.reset('mode.toggleEdit');
    expect(registry.get('mode.toggleEdit').currentCombo).toBe('Ctrl+E');
  });
});
