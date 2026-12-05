import * as ToastPrimitive from '@radix-ui/react-toast';
import { cva, type VariantProps } from 'class-variance-authority';
import { X } from 'lucide-react';
import { forwardRef, type ComponentPropsWithoutRef, type ElementRef } from 'react';
import { cn, t } from '@renderer/lib';

export const toastVariants = cva(
  [
    'group pointer-events-auto relative flex w-full items-start justify-between gap-3 overflow-hidden',
    'rounded-panel border bg-surface p-3.5 text-primary shadow-elevated transition-all',
  ],
  {
    variants: {
      variant: {
        default: 'border-default',
        accent: 'border-accent bg-accent-subtle',
      },
      size: {
        sm: 'p-2.5 text-sm',
        md: 'p-3.5 text-base',
      },
      tone: {
        default: '',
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

export interface IToastProps
  extends ComponentPropsWithoutRef<typeof ToastPrimitive.Root>,
    VariantProps<typeof toastVariants> {}

const ToastRoot = forwardRef<
  ElementRef<typeof ToastPrimitive.Root>,
  IToastProps
>(function ToastRoot({ className, variant, size, tone, ...props }, ref) {
  return (
    <ToastPrimitive.Root
      ref={ref}
      className={cn(toastVariants({ variant, size, tone }), className)}
      {...props}
    />
  );
});

const ToastViewport = forwardRef<
  ElementRef<typeof ToastPrimitive.Viewport>,
  ComponentPropsWithoutRef<typeof ToastPrimitive.Viewport>
>(function ToastViewport({ className, ...props }, ref) {
  return (
    <ToastPrimitive.Viewport
      ref={ref}
      className={cn(
        'fixed bottom-4 right-4 z-50 flex max-h-screen w-full max-w-sm flex-col gap-2 outline-none',
        className,
      )}
      {...props}
    />
  );
});

const ToastTitle = forwardRef<
  ElementRef<typeof ToastPrimitive.Title>,
  ComponentPropsWithoutRef<typeof ToastPrimitive.Title>
>(function ToastTitle({ className, ...props }, ref) {
  return (
    <ToastPrimitive.Title
      ref={ref}
      className={cn('text-sm font-semibold text-primary', className)}
      {...props}
    />
  );
});

const ToastDescription = forwardRef<
  ElementRef<typeof ToastPrimitive.Description>,
  ComponentPropsWithoutRef<typeof ToastPrimitive.Description>
>(function ToastDescription({ className, ...props }, ref) {
  return (
    <ToastPrimitive.Description
      ref={ref}
      className={cn('text-sm text-secondary', className)}
      {...props}
    />
  );
});

const ToastClose = forwardRef<
  ElementRef<typeof ToastPrimitive.Close>,
  ComponentPropsWithoutRef<typeof ToastPrimitive.Close>
>(function ToastClose({ className, ...props }, ref) {
  return (
    <ToastPrimitive.Close
      ref={ref}
      aria-label={t('common.close')}
      className={cn(
        'inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-control text-secondary hover:bg-hover',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus',
        className,
      )}
      {...props}
    >
      <X size={14} aria-hidden="true" />
    </ToastPrimitive.Close>
  );
});

export const Toast = Object.assign(ToastRoot, {
  Provider: ToastPrimitive.Provider,
  Viewport: ToastViewport,
  Title: ToastTitle,
  Description: ToastDescription,
  Action: ToastPrimitive.Action,
  Close: ToastClose,
});
