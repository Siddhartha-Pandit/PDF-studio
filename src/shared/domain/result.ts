export interface IAppError {
  readonly code: string;
  readonly message: string;
  readonly cause?: unknown;
}

export type Result<T, E = IAppError> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: E };

export function ok<T>(value: T): Result<T, never> {
  return { ok: true, value };
}

export function err<E = IAppError>(error: E): Result<never, E> {
  return { ok: false, error };
}
