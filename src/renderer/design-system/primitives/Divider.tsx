import * as SeparatorPrimitive from '@radix-ui/react-separator';
import { cva, type VariantProps } from 'class-variance-authority';
import { forwardRef, type ComponentPropsWithoutRef, type ElementRef } from 'react';
import { cn } from '@renderer/lib';

export const dividerVariants = cva('shrink-0', {
  variants: {
    orientation: {
      horizontal: 'h-px w-full',
      vertical: 'h-full w-px',
    },
    tone: {
      default: 'bg-hover',
      strong: 'border-strong bg-hover',
    },
  },
  defaultVariants: {
    orientation: 'horizontal',
    tone: 'default',
  },
});

export interface IDividerProps
  extends Omit<ComponentPropsWithoutRef<typeof SeparatorPrimitive.Root>, 'orientation'>,
    VariantProps<typeof dividerVariants> {}

export const Divider = forwardRef<
  ElementRef<typeof SeparatorPrimitive.Root>,
  IDividerProps
>(function Divider({ className, orientation = 'horizontal', tone, decorative = true, ...props }, ref) {
  const resolvedOrientation = orientation ?? 'horizontal';
  return (
    <SeparatorPrimitive.Root
      ref={ref}
      decorative={decorative}
      orientation={resolvedOrientation}
      className={cn(
        dividerVariants({ orientation: resolvedOrientation, tone }),
        tone === 'strong' && resolvedOrientation === 'horizontal' ? 'border-t border-strong bg-transparent' : '',
        tone === 'strong' && resolvedOrientation === 'vertical' ? 'border-l border-strong bg-transparent' : '',
        tone === 'default' && resolvedOrientation === 'horizontal' ? 'border-t border-default bg-transparent' : '',
        tone === 'default' && resolvedOrientation === 'vertical' ? 'border-l border-default bg-transparent' : '',
        className,
      )}
      {...props}
    />
  );
});
