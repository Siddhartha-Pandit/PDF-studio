import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import { cva, type VariantProps } from 'class-variance-authority';
import {
  forwardRef,
  type ComponentPropsWithoutRef,
  type ElementRef,
  type ReactNode,
} from 'react';
import { cn } from '@renderer/lib';

export const tooltipContentVariants = cva(
  [
    'z-50 overflow-hidden rounded-control border border-default bg-surface text-primary shadow-elevated',
    'animate-in fade-in-0 zoom-in-95',
  ],
  {
    variants: {
      variant: {
        default: 'bg-surface text-primary',
        panel: 'bg-panel text-primary',
      },
      size: {
        sm: 'px-2 py-1 text-xs',
        md: 'px-2.5 py-1.5 text-sm',
      },
      tone: {
        default: 'border-default',
        strong: 'border-strong',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'sm',
      tone: 'default',
    },
  },
);

export interface ITooltipContentProps
  extends ComponentPropsWithoutRef<typeof TooltipPrimitive.Content>,
    VariantProps<typeof tooltipContentVariants> {}

const TooltipContent = forwardRef<
  ElementRef<typeof TooltipPrimitive.Content>,
  ITooltipContentProps
>(function TooltipContent({ className, variant, size, tone, sideOffset = 6, ...props }, ref) {
  return (
    <TooltipPrimitive.Portal>
      <TooltipPrimitive.Content
        ref={ref}
        sideOffset={sideOffset}
        className={cn(tooltipContentVariants({ variant, size, tone }), className)}
        {...props}
      />
    </TooltipPrimitive.Portal>
  );
});

export interface ITooltipProps extends VariantProps<typeof tooltipContentVariants> {
  readonly content: ReactNode;
  readonly children: ReactNode;
  readonly side?: 'top' | 'right' | 'bottom' | 'left';
  readonly delayDuration?: number;
}

function TooltipBase({
  content,
  children,
  side = 'top',
  delayDuration,
  variant,
  size,
  tone,
}: ITooltipProps): JSX.Element {
  return (
    <TooltipPrimitive.Root delayDuration={delayDuration}>
      <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
      <TooltipContent side={side} variant={variant} size={size} tone={tone}>
        {content}
      </TooltipContent>
    </TooltipPrimitive.Root>
  );
}

export const Tooltip = Object.assign(TooltipBase, {
  Provider: TooltipPrimitive.Provider,
  Root: TooltipPrimitive.Root,
  Trigger: TooltipPrimitive.Trigger,
  Content: TooltipContent,
});
