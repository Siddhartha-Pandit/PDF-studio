import { ok, type ICommand } from '@shared/domain';

/**
 * Creates a reversible Edit-mode ICommand (rejected by ModeController in Read mode).
 */
export function createContentEditCommand(params: {
  readonly id?: string;
  readonly label: string;
  readonly type: string;
  readonly apply: () => void;
  readonly revert: () => void;
  readonly payload?: Record<string, unknown>;
}): ICommand {
  const id = params.id ?? `edit-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  return {
    id,
    type: params.type,
    label: params.label,
    mode: 'edit',
    execute: () => {
      params.apply();
      return ok(undefined);
    },
    undo: () => {
      params.revert();
      return ok(undefined);
    },
    serialize: () => ({
      id,
      type: params.type,
      mode: 'edit',
      payload: params.payload ?? {},
      timestamp: Date.now(),
    }),
  };
}
