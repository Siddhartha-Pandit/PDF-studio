import { useSyncExternalStore } from 'react';
import type { CommandStack, ICommandStackSnapshot } from '@shared/domain';

/**
 * Reactively subscribes to a shared CommandStack (undo/redo counts and labels).
 */
export function useCommandStack(stack: CommandStack): ICommandStackSnapshot {
  return useSyncExternalStore(
    (listener) => stack.subscribe(listener),
    () => stack.getSnapshot(),
    () => stack.getSnapshot(),
  );
}
