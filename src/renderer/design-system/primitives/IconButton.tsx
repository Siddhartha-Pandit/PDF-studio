import { cva, type VariantProps } from 'class-variance-authority';
import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cn } from '@renderer/lib';

export const iconButtonVariants = cva(
  [
    'inline-flex items-center justify-center rounded-control transition-colors shrink-0',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-app',
    'disabled:pointer-events-none disabled:opacity-50',
  ],
  {
    variants: {
      variant: {
        ghost: 'bg-transparent text-primary hover:bg-hover',
        secondary: 'bg-surface text-primary border border-default hover:bg-hover',
        primary: 'bg-accent text-on-accent hover:bg-accent-hover',
        outline: 'bg-transparent text-primary border border-strong hover:bg-hover',
      },
      size: {
        sm: 'h-7 w-7 text-sm',
        md: 'h-8 w-8 text-base',
        lg: 'h-10 w-10 text-md',
      },
      tone: {
        default: '',
        accent: 'border-accent',
      },
      active: {
        true: 'bg-accent-subtle text-primary border border-accent',
        false: '',
      },
    },
    defaultVariants: {
      variant: 'ghost',
      size: 'md',
      tone: 'default',
      active: false,
    },
  },
);

export interface IIconButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof iconButtonVariants> {
  readonly 'aria-label': string;
}

export const IconButton = forwardRef<HTMLButtonElement, IIconButtonProps>(function IconButton(
  { className, variant, size, tone, active, type = 'button', ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      aria-pressed={active ?? undefined}
      className={cn(iconButtonVariants({ variant, size, tone, active }), className)}
      {...props}
    />
  );
});
