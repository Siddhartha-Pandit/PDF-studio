import * as SliderPrimitive from '@radix-ui/react-slider';
import { cva, type VariantProps } from 'class-variance-authority';
import { forwardRef, type ComponentPropsWithoutRef, type ElementRef } from 'react';
import { cn } from '@renderer/lib';

export const sliderVariants = cva(
  'relative flex w-full touch-none select-none items-center',
  {
    variants: {
      size: {
        sm: 'h-4',
        md: 'h-5',
      },
      tone: {
        default: '',
        accent: '',
      },
    },
    defaultVariants: {
      size: 'md',
      tone: 'default',
    },
  },
);

export interface ISliderProps
  extends ComponentPropsWithoutRef<typeof SliderPrimitive.Root>,
    VariantProps<typeof sliderVariants> {
  readonly thumbLabel?: string;
}

export const Slider = forwardRef<
  ElementRef<typeof SliderPrimitive.Root>,
  ISliderProps
>(function Slider({ className, size, tone, thumbLabel = 'Value', ...props }, ref) {
  const thumbSize = size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4';
  const trackSize = size === 'sm' ? 'h-1' : 'h-1.5';

  return (
    <SliderPrimitive.Root
      ref={ref}
      className={cn(sliderVariants({ size, tone }), className)}
      {...props}
    >
      <SliderPrimitive.Track
        className={cn('relative w-full grow overflow-hidden rounded-full bg-hover', trackSize)}
      >
        <SliderPrimitive.Range className="absolute h-full bg-accent" />
      </SliderPrimitive.Track>
      <SliderPrimitive.Thumb
        aria-label={thumbLabel}
        className={cn(
          'block rounded-full border-2 border-accent bg-surface shadow-elevated transition-colors',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-app',
          'disabled:pointer-events-none disabled:opacity-50',
          thumbSize,
        )}
      />
    </SliderPrimitive.Root>
  );
});
