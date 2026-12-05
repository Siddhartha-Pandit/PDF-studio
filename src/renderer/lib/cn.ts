import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

const customTwMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': ['text-xs', 'text-sm', 'text-base', 'text-md', 'text-lg', 'text-xl'],
      rounded: ['rounded-control', 'rounded-panel'],
      shadow: ['shadow-elevated', 'shadow-none'],
    },
  },
});

/**
 * Merges conditional class names and resolves Tailwind utility conflicts.
 */
export function cn(...inputs: ClassValue[]): string {
  return customTwMerge(clsx(inputs));
}
