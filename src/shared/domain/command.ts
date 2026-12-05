import type { IAppError, Result } from './result';

export type CommandMode = 'annotate' | 'edit';

export interface ISerializedCommand {
  readonly id: string;
  readonly type: string;
  readonly mode: CommandMode;
  readonly payload: Record<string, unknown>;
  readonly timestamp: number;
}

export interface ICommand<TResult = void> {
  readonly id: string;
  readonly type: string;
  readonly label: string;
  readonly mode: CommandMode;
  execute(): Promise<Result<TResult, IAppError>> | Result<TResult, IAppError>;
  undo(): Promise<Result<void, IAppError>> | Result<void, IAppError>;
  serialize(): ISerializedCommand;
}
