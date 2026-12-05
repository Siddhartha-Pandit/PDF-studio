import { cva, type VariantProps } from 'class-variance-authority';
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@renderer/lib';

export const buttonVariants = cva(
  [
    'inline-flex items-center justify-center gap-2 rounded-control font-medium transition-colors',
    'select-none whitespace-nowrap',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2 focus-visible:ring-offset-app',
    'disabled:pointer-events-none disabled:opacity-50',
  ],
  {
    variants: {
      variant: {
        primary: 'bg-accent text-on-accent font-semibold hover:bg-accent-hover shadow-none',
        secondary: 'bg-surface text-primary border border-default hover:bg-hover',
        outline: 'bg-transparent text-primary border border-strong hover:bg-hover',
        ghost: 'bg-transparent text-primary hover:bg-hover',
        subtle: 'bg-accent-subtle text-primary hover:bg-hover',
      },
      size: {
        sm: 'h-7 px-2.5 text-sm',
        md: 'h-8 px-3 text-base',
        lg: 'h-10 px-4 text-base',
      },
      tone: {
        default: '',
        accent: 'border-accent',
      },
    },
    defaultVariants: {
      variant: 'secondary',
      size: 'md',
      tone: 'default',
    },
  },
);

export interface IButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  readonly leadingIcon?: ReactNode;
  readonly trailingIcon?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, IButtonProps>(function Button(
  { className, variant, size, tone, type = 'button', leadingIcon, trailingIcon, children, ...props },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(buttonVariants({ variant, size, tone }), className)}
      {...props}
    >
      {leadingIcon ? <span className="inline-flex shrink-0">{leadingIcon}</span> : null}
      {children}
      {trailingIcon ? <span className="inline-flex shrink-0">{trailingIcon}</span> : null}
    </button>
  );
});
