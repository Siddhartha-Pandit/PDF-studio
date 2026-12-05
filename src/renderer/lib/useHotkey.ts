import { useEffect } from 'react';

export interface IHotkeyOptions {
  readonly enabled?: boolean;
  readonly preventDefault?: boolean;
}

/**
 * Registers a normalized keyboard shortcut listener (e.g. "Ctrl+E", "Ctrl+K", "Escape").
 */
export function useHotkey(
  combo: string,
  handler: (event: KeyboardEvent) => void,
  options: IHotkeyOptions = {},
): void {
  const { enabled = true, preventDefault = true } = options;

  useEffect(() => {
    if (!enabled) {
      return;
    }

    const parts = combo
      .toLowerCase()
      .split('+')
      .map((part) => part.trim());

    const needsCtrl = parts.includes('ctrl') || parts.includes('mod');
    const needsShift = parts.includes('shift');
    const needsAlt = parts.includes('alt');
    const keyPart = parts.find(
      (part) => part !== 'ctrl' && part !== 'mod' && part !== 'shift' && part !== 'alt',
    );

    const onKeyDown = (event: KeyboardEvent): void => {
      const hasCtrl = event.ctrlKey || event.metaKey;
      if (needsCtrl !== hasCtrl) return;
      if (needsShift !== event.shiftKey) return;
      if (needsAlt !== event.altKey) return;
      if (keyPart && event.key.toLowerCase() !== keyPart) return;

      if (preventDefault) {
        event.preventDefault();
      }
      handler(event);
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [combo, handler, enabled, preventDefault]);
}
