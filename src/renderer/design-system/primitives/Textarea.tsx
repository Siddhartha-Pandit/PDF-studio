import { cva, type VariantProps } from 'class-variance-authority';
import { forwardRef, type TextareaHTMLAttributes } from 'react';
import { cn } from '@renderer/lib';

export const textareaVariants = cva(
  [
    'w-full rounded-control text-primary placeholder:text-muted transition-colors resize-y',
    'border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus',
    'disabled:cursor-not-allowed disabled:opacity-50',
  ],
  {
    variants: {
      variant: {
        default: 'bg-surface border-default focus-visible:border-strong',
        panel: 'bg-panel border-default focus-visible:border-strong',
      },
      size: {
        sm: 'min-h-[64px] px-2.5 py-1.5 text-sm',
        md: 'min-h-[88px] px-3 py-2 text-base',
        lg: 'min-h-[120px] px-3.5 py-2.5 text-base',
      },
      tone: {
        default: '',
        accent: 'border-accent',
        strong: 'border-strong',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'md',
      tone: 'default',
    },
  },
);

export interface ITextareaProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement>,
    VariantProps<typeof textareaVariants> {}

export const Textarea = forwardRef<HTMLTextAreaElement, ITextareaProps>(function Textarea(
  { className, variant, size, tone, ...props },
  ref,
) {
  return (
    <textarea
      ref={ref}
      className={cn(textareaVariants({ variant, size, tone }), className)}
      {...props}
    />
  );
});
