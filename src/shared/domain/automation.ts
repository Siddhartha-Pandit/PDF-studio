import type { IAppError, Result } from './result';

export interface IActionStepContext {
  readonly documentId: string;
  readonly filePath: string;
  readonly params: Readonly<Record<string, unknown>>;
}

export interface IActionStep {
  readonly id: string;
  readonly label: string;
  readonly description: string;
  validate(params: Readonly<Record<string, unknown>>): Result<void, IAppError>;
  execute(context: IActionStepContext): Promise<Result<void, IAppError>>;
}
