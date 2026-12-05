import * as ScrollAreaPrimitive from '@radix-ui/react-scroll-area';
import { cva, type VariantProps } from 'class-variance-authority';
import { forwardRef, type ComponentPropsWithoutRef, type ElementRef } from 'react';
import { cn } from '@renderer/lib';

export const scrollAreaVariants = cva('relative overflow-hidden', {
  variants: {
    variant: {
      default: '',
      surface: 'bg-surface rounded-panel border border-default',
      panel: 'bg-panel',
    },
    size: {
      sm: '',
      md: '',
    },
    tone: {
      default: '',
      subtle: '',
    },
  },
  defaultVariants: {
    variant: 'default',
    size: 'md',
    tone: 'default',
  },
});

export interface IScrollAreaProps
  extends ComponentPropsWithoutRef<typeof ScrollAreaPrimitive.Root>,
    VariantProps<typeof scrollAreaVariants> {
  readonly orientation?: 'vertical' | 'horizontal' | 'both';
}

export const ScrollArea = forwardRef<
  ElementRef<typeof ScrollAreaPrimitive.Root>,
  IScrollAreaProps
>(function ScrollArea(
  { className, variant, size, tone, orientation = 'vertical', children, ...props },
  ref,
) {
  const showVertical = orientation === 'vertical' || orientation === 'both';
  const showHorizontal = orientation === 'horizontal' || orientation === 'both';

  return (
    <ScrollAreaPrimitive.Root
      ref={ref}
      className={cn(scrollAreaVariants({ variant, size, tone }), className)}
      {...props}
    >
      <ScrollAreaPrimitive.Viewport className="h-full w-full rounded-[inherit]">
        {children}
      </ScrollAreaPrimitive.Viewport>
      {showVertical ? (
        <ScrollAreaPrimitive.ScrollAreaScrollbar
          orientation="vertical"
          className="flex touch-none select-none p-0.5 transition-colors w-2.5 border-l border-transparent"
        >
          <ScrollAreaPrimitive.ScrollAreaThumb className="relative flex-1 rounded-full bg-hover border border-default" />
        </ScrollAreaPrimitive.ScrollAreaScrollbar>
      ) : null}
      {showHorizontal ? (
        <ScrollAreaPrimitive.ScrollAreaScrollbar
          orientation="horizontal"
          className="flex touch-none select-none p-0.5 transition-colors h-2.5 flex-col border-t border-transparent"
        >
          <ScrollAreaPrimitive.ScrollAreaThumb className="relative flex-1 rounded-full bg-hover border border-default" />
        </ScrollAreaPrimitive.ScrollAreaScrollbar>
      ) : null}
      <ScrollAreaPrimitive.Corner />
    </ScrollAreaPrimitive.Root>
  );
});
