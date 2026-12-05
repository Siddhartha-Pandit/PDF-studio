import type { ICommand } from './command';
import type { IModeController } from './modeController';
import { ok, type IAppError, type Result } from './result';

export type CommandStackListener = () => void;

export interface ICommandStackSnapshot {
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly undoLabel: string | null;
  readonly redoLabel: string | null;
  readonly undoCount: number;
  readonly redoCount: number;
}

/**
 * Executes, undoes, and redoes ICommand objects while enforcing ModeController rules.
 */
export class CommandStack {
  private readonly undoStack: ICommand<unknown>[] = [];
  private readonly redoStack: ICommand<unknown>[] = [];
  private readonly listeners = new Set<CommandStackListener>();
  private readonly modeController: IModeController;
  private snapshot: ICommandStackSnapshot;

  public constructor(modeController: IModeController) {
    this.modeController = modeController;
    this.snapshot = this.computeSnapshot();
  }

  public canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  public canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  public peekUndo(): ICommand<unknown> | undefined {
    return this.undoStack[this.undoStack.length - 1];
  }

  public peekRedo(): ICommand<unknown> | undefined {
    return this.redoStack[this.redoStack.length - 1];
  }

  public getUndoHistory(): readonly ICommand<unknown>[] {
    return [...this.undoStack];
  }

  public getRedoHistory(): readonly ICommand<unknown>[] {
    return [...this.redoStack];
  }

  public getSnapshot(): ICommandStackSnapshot {
    return this.snapshot;
  }

  public subscribe(listener: CommandStackListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public async execute<T>(command: ICommand<T>): Promise<Result<T, IAppError>> {
    const result = await this.modeController.executeCommand(command);
    if (!result.ok) {
      return result;
    }
    this.undoStack.push(command as ICommand<unknown>);
    this.redoStack.length = 0;
    this.notify();
    return result;
  }

  public async undo(): Promise<Result<void, IAppError>> {
    const command = this.undoStack[this.undoStack.length - 1];
    if (!command) {
      return ok(undefined);
    }
    const modeCheck = this.modeController.assertCanExecute(command);
    if (!modeCheck.ok) {
      return modeCheck;
    }
    this.undoStack.pop();
    const undone = await command.undo();
    if (!undone.ok) {
      this.undoStack.push(command);
      return undone;
    }
    this.redoStack.push(command);
    this.notify();
    return ok(undefined);
  }

  public async redo(): Promise<Result<void, IAppError>> {
    const command = this.redoStack[this.redoStack.length - 1];
    if (!command) {
      return ok(undefined);
    }
    const modeCheck = this.modeController.assertCanExecute(command);
    if (!modeCheck.ok) {
      return modeCheck;
    }
    this.redoStack.pop();
    const result = await this.modeController.executeCommand(command);
    if (!result.ok) {
      this.redoStack.push(command);
      return result;
    }
    this.undoStack.push(command);
    this.notify();
    return ok(undefined);
  }

  public clear(): void {
    if (this.undoStack.length === 0 && this.redoStack.length === 0) {
      return;
    }
    this.undoStack.length = 0;
    this.redoStack.length = 0;
    this.notify();
  }

  private computeSnapshot(): ICommandStackSnapshot {
    const topUndo = this.undoStack[this.undoStack.length - 1];
    const topRedo = this.redoStack[this.redoStack.length - 1];
    return {
      canUndo: this.undoStack.length > 0,
      canRedo: this.redoStack.length > 0,
      undoLabel: topUndo?.label ?? null,
      redoLabel: topRedo?.label ?? null,
      undoCount: this.undoStack.length,
      redoCount: this.redoStack.length,
    };
  }

  private notify(): void {
    this.snapshot = this.computeSnapshot();
    for (const listener of this.listeners) {
      listener();
    }
  }
}
