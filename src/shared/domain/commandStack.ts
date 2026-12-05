import type { ICommand } from './command';
import type { IModeController } from './modeController';
import { ok, type IAppError, type Result } from './result';

/**
 * Executes, undoes, and redoes ICommand objects while enforcing ModeController rules.
 */
export class CommandStack {
  private readonly undoStack: ICommand<unknown>[] = [];
  private readonly redoStack: ICommand<unknown>[] = [];
  private readonly modeController: IModeController;

  public constructor(modeController: IModeController) {
    this.modeController = modeController;
  }

  public canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  public canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  public getUndoHistory(): readonly ICommand<unknown>[] {
    return [...this.undoStack];
  }

  public async execute<T>(command: ICommand<T>): Promise<Result<T, IAppError>> {
    const result = await this.modeController.executeCommand(command);
    if (!result.ok) {
      return result;
    }
    this.undoStack.push(command as ICommand<unknown>);
    this.redoStack.length = 0;
    return result;
  }

  public async undo(): Promise<Result<void, IAppError>> {
    const command = this.undoStack.pop();
    if (!command) {
      return ok(undefined);
    }
    const modeCheck = this.modeController.assertCanExecute(command);
    if (!modeCheck.ok) {
      this.undoStack.push(command);
      return modeCheck;
    }
    const undone = await command.undo();
    if (!undone.ok) {
      this.undoStack.push(command);
      return undone;
    }
    this.redoStack.push(command);
    return ok(undefined);
  }

  public async redo(): Promise<Result<void, IAppError>> {
    const command = this.redoStack.pop();
    if (!command) {
      return ok(undefined);
    }
    const result = await this.modeController.executeCommand(command);
    if (!result.ok) {
      this.redoStack.push(command);
      return result;
    }
    this.undoStack.push(command);
    return ok(undefined);
  }

  public clear(): void {
    this.undoStack.length = 0;
    this.redoStack.length = 0;
  }
}
