export type ShortcutActionId =
  | 'mode.toggleEdit'
  | 'commandPalette.open'
  | 'file.open'
  | 'file.save'
  | 'file.saveAs'
  | 'edit.undo'
  | 'edit.redo'
  | 'view.search'
  | 'view.zoomIn'
  | 'view.zoomOut'
  | 'view.zoomReset'
  | 'view.toggleSidebar'
  | 'view.toggleTheme';

export interface IShortcutBinding {
  readonly id: ShortcutActionId;
  readonly labelKey: string;
  readonly defaultCombo: string;
  readonly currentCombo: string;
  readonly customizable: boolean;
}

export const DEFAULT_SHORTCUTS: Readonly<Record<ShortcutActionId, IShortcutBinding>> = {
  'mode.toggleEdit': {
    id: 'mode.toggleEdit',
    labelKey: 'shortcut.mode.toggleEdit',
    defaultCombo: 'Ctrl+E',
    currentCombo: 'Ctrl+E',
    customizable: true,
  },
  'commandPalette.open': {
    id: 'commandPalette.open',
    labelKey: 'shortcut.commandPalette.open',
    defaultCombo: 'Ctrl+K',
    currentCombo: 'Ctrl+K',
    customizable: true,
  },
  'file.open': {
    id: 'file.open',
    labelKey: 'shortcut.file.open',
    defaultCombo: 'Ctrl+O',
    currentCombo: 'Ctrl+O',
    customizable: true,
  },
  'file.save': {
    id: 'file.save',
    labelKey: 'shortcut.file.save',
    defaultCombo: 'Ctrl+S',
    currentCombo: 'Ctrl+S',
    customizable: true,
  },
  'file.saveAs': {
    id: 'file.saveAs',
    labelKey: 'shortcut.file.saveAs',
    defaultCombo: 'Ctrl+Shift+S',
    currentCombo: 'Ctrl+Shift+S',
    customizable: true,
  },
  'edit.undo': {
    id: 'edit.undo',
    labelKey: 'shortcut.edit.undo',
    defaultCombo: 'Ctrl+Z',
    currentCombo: 'Ctrl+Z',
    customizable: true,
  },
  'edit.redo': {
    id: 'edit.redo',
    labelKey: 'shortcut.edit.redo',
    defaultCombo: 'Ctrl+Shift+Z',
    currentCombo: 'Ctrl+Shift+Z',
    customizable: true,
  },
  'view.search': {
    id: 'view.search',
    labelKey: 'shortcut.view.search',
    defaultCombo: 'Ctrl+F',
    currentCombo: 'Ctrl+F',
    customizable: true,
  },
  'view.zoomIn': {
    id: 'view.zoomIn',
    labelKey: 'shortcut.view.zoomIn',
    defaultCombo: 'Ctrl+=',
    currentCombo: 'Ctrl+=',
    customizable: true,
  },
  'view.zoomOut': {
    id: 'view.zoomOut',
    labelKey: 'shortcut.view.zoomOut',
    defaultCombo: 'Ctrl+-',
    currentCombo: 'Ctrl+-',
    customizable: true,
  },
  'view.zoomReset': {
    id: 'view.zoomReset',
    labelKey: 'shortcut.view.zoomReset',
    defaultCombo: 'Ctrl+0',
    currentCombo: 'Ctrl+0',
    customizable: true,
  },
  'view.toggleSidebar': {
    id: 'view.toggleSidebar',
    labelKey: 'shortcut.view.toggleSidebar',
    defaultCombo: 'Ctrl+B',
    currentCombo: 'Ctrl+B',
    customizable: true,
  },
  'view.toggleTheme': {
    id: 'view.toggleTheme',
    labelKey: 'shortcut.view.toggleTheme',
    defaultCombo: 'Ctrl+Shift+T',
    currentCombo: 'Ctrl+Shift+T',
    customizable: true,
  },
};

export class ShortcutRegistry {
  private readonly bindings = new Map<ShortcutActionId, IShortcutBinding>();

  public constructor(initial: Readonly<Record<ShortcutActionId, IShortcutBinding>> = DEFAULT_SHORTCUTS) {
    for (const binding of Object.values(initial)) {
      this.bindings.set(binding.id, { ...binding });
    }
  }

  public get(id: ShortcutActionId): IShortcutBinding {
    const binding = this.bindings.get(id);
    if (!binding) {
      throw new Error(`Unknown shortcut action: ${id}`);
    }
    return binding;
  }

  public getAll(): readonly IShortcutBinding[] {
    return Array.from(this.bindings.values());
  }

  public setBinding(id: ShortcutActionId, combo: string): IShortcutBinding {
    const current = this.get(id);
    if (!current.customizable) {
      return current;
    }
    const updated: IShortcutBinding = { ...current, currentCombo: combo };
    this.bindings.set(id, updated);
    return updated;
  }

  public reset(id?: ShortcutActionId): void {
    if (id) {
      const current = this.get(id);
      this.bindings.set(id, { ...current, currentCombo: current.defaultCombo });
      return;
    }
    for (const [key, binding] of this.bindings.entries()) {
      this.bindings.set(key, { ...binding, currentCombo: binding.defaultCombo });
    }
  }
}

export const shortcutRegistry = new ShortcutRegistry();
