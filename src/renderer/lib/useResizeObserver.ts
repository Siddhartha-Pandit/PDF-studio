import { useEffect, useState, type RefObject } from 'react';

export interface IElementSize {
  readonly width: number;
  readonly height: number;
}

/**
 * Observes border-box dimensions of a target DOM element.
 */
export function useResizeObserver<T extends HTMLElement>(ref: RefObject<T | null>): IElementSize {
  const [size, setSize] = useState<IElementSize>({ width: 0, height: 0 });

  useEffect(() => {
    const element = ref.current;
    if (!element || typeof ResizeObserver === 'undefined') {
      return;
    }

    const update = (): void => {
      const rect = element.getBoundingClientRect();
      setSize({ width: rect.width, height: rect.height });
    };

    update();
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      setSize({
        width: entry.contentRect.width,
        height: entry.contentRect.height,
      });
    });

    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);

  return size;
}
