import type { ICommand } from './command';
import { err, ok, type IAppError, type Result } from './result';
import type { IToolDefinition } from './toolRegistry';

export type AppMode = 'read' | 'edit';

export type ModeChangeListener = (mode: AppMode) => void;

export interface IModeExitOptions {
  readonly hasUnsavedChanges: boolean;
  readonly onUnsavedChanges?: () => Promise<'save' | 'discard' | 'cancel'>;
}

export interface IModeController {
  getMode(): AppMode;
  canExecute(command: Pick<ICommand, 'mode'>): boolean;
  assertCanExecute(command: Pick<ICommand, 'mode'>): Result<void, IAppError>;
  canRunTool(tool: Pick<IToolDefinition, 'mode'>): boolean;
  assertCanRunTool(tool: Pick<IToolDefinition, 'mode' | 'label'>): Result<void, IAppError>;
  executeCommand<T>(command: ICommand<T>): Promise<Result<T, IAppError>>;
  enterEditMode(): AppMode;
  exitEditMode(options?: IModeExitOptions): Promise<Result<AppMode, IAppError>>;
  subscribe(listener: ModeChangeListener): () => void;
}

/**
 * Enforces Read/Edit mode boundaries in core logic (CLAUDE.md section 1 & 5).
 * Default mode is 'read'; 'edit' commands are rejected unless Edit mode is active.
 */
export class ModeController implements IModeController {
  private mode: AppMode = 'read';
  private readonly listeners = new Set<ModeChangeListener>();

  public getMode(): AppMode {
    return this.mode;
  }

  public canExecute(command: Pick<ICommand, 'mode'>): boolean {
    if (this.mode === 'read' && command.mode === 'edit') {
      return false;
    }
    return true;
  }

  public assertCanExecute(command: Pick<ICommand, 'mode'>): Result<void, IAppError> {
    if (!this.canExecute(command)) {
      return err({
        code: 'MODE_VIOLATION',
        message: 'Edit commands are not allowed while in Read mode.',
      });
    }
    return ok(undefined);
  }

  public canRunTool(tool: Pick<IToolDefinition, 'mode'>): boolean {
    if (this.mode === 'read' && tool.mode === 'edit') {
      return false;
    }
    return true;
  }

  public assertCanRunTool(
    tool: Pick<IToolDefinition, 'mode' | 'label'>,
  ): Result<void, IAppError> {
    if (!this.canRunTool(tool)) {
      return err({
        code: 'MODE_VIOLATION',
        message: `"${tool.label}" requires Edit mode. Press Ctrl+E or click Edit to switch modes.`,
      });
    }
    return ok(undefined);
  }

  public async executeCommand<T>(command: ICommand<T>): Promise<Result<T, IAppError>> {
    const check = this.assertCanExecute(command);
    if (!check.ok) {
      return check;
    }
    return await command.execute();
  }

  public enterEditMode(): AppMode {
    if (this.mode !== 'edit') {
      this.mode = 'edit';
      this.notify();
    }
    return this.mode;
  }

  public async exitEditMode(options?: IModeExitOptions): Promise<Result<AppMode, IAppError>> {
    if (this.mode === 'read') {
      return ok('read');
    }

    if (options?.hasUnsavedChanges) {
      if (!options.onUnsavedChanges) {
        return err({
          code: 'UNSAVED_CHANGES',
          message: 'Cannot exit Edit mode with unsaved changes without user confirmation.',
        });
      }
      const resolution = await options.onUnsavedChanges();
      if (resolution === 'cancel') {
        return ok('edit');
      }
    }

    this.mode = 'read';
    this.notify();
    return ok('read');
  }

  public subscribe(listener: ModeChangeListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    for (const listener of this.listeners) {
      listener(this.mode);
    }
  }
}
