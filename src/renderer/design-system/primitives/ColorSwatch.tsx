import { cva, type VariantProps } from 'class-variance-authority';
import { Check } from 'lucide-react';
import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cn } from '@renderer/lib';

export const colorSwatchVariants = cva(
  [
    'inline-flex shrink-0 items-center justify-center border transition-transform',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-app',
    'disabled:pointer-events-none disabled:opacity-50',
  ],
  {
    variants: {
      variant: {
        circle: 'rounded-full',
        square: 'rounded-control',
      },
      size: {
        sm: 'h-5 w-5',
        md: 'h-6 w-6',
        lg: 'h-8 w-8',
      },
      tone: {
        default: 'border-strong',
        subtle: 'border-default',
      },
      selected: {
        true: 'ring-2 ring-focus ring-offset-2 ring-offset-app scale-105',
        false: 'hover:scale-105',
      },
    },
    defaultVariants: {
      variant: 'circle',
      size: 'md',
      tone: 'default',
      selected: false,
    },
  },
);

export interface IColorSwatchProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'color'>,
    VariantProps<typeof colorSwatchVariants> {
  /** Content color value (e.g. from annotationColors.ts). */
  readonly color: string;
  readonly label: string;
}

export const ColorSwatch = forwardRef<HTMLButtonElement, IColorSwatchProps>(function ColorSwatch(
  { className, variant, size, tone, selected = false, color, label, type = 'button', style, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      aria-pressed={Boolean(selected)}
      title={label}
      style={{ ...style, backgroundColor: color }}
      className={cn(colorSwatchVariants({ variant, size, tone, selected }), className)}
      {...props}
    >
      {selected ? <Check size={12} strokeWidth={2.5} className="text-primary" aria-hidden="true" /> : null}
    </button>
  );
});
