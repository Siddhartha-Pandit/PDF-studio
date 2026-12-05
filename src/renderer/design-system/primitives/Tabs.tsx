import * as TabsPrimitive from '@radix-ui/react-tabs';
import { cva, type VariantProps } from 'class-variance-authority';
import { forwardRef, type ComponentPropsWithoutRef, type ElementRef } from 'react';
import { cn } from '@renderer/lib';

export const tabsListVariants = cva(
  'inline-flex items-center rounded-control border border-default bg-panel p-1',
  {
    variants: {
      variant: {
        default: 'bg-panel',
        underline: 'rounded-none border-0 border-b border-default bg-transparent p-0 gap-2',
      },
      size: {
        sm: 'gap-1 text-sm',
        md: 'gap-1 text-base',
      },
      tone: {
        default: '',
        accent: '',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'md',
      tone: 'default',
    },
  },
);

export interface ITabsListProps
  extends ComponentPropsWithoutRef<typeof TabsPrimitive.List>,
    VariantProps<typeof tabsListVariants> {}

const TabsList = forwardRef<
  ElementRef<typeof TabsPrimitive.List>,
  ITabsListProps
>(function TabsList({ className, variant, size, tone, ...props }, ref) {
  return (
    <TabsPrimitive.List
      ref={ref}
      className={cn(tabsListVariants({ variant, size, tone }), className)}
      {...props}
    />
  );
});

const TabsTrigger = forwardRef<
  ElementRef<typeof TabsPrimitive.Trigger>,
  ComponentPropsWithoutRef<typeof TabsPrimitive.Trigger>
>(function TabsTrigger({ className, ...props }, ref) {
  return (
    <TabsPrimitive.Trigger
      ref={ref}
      className={cn(
        'inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-control px-3 py-1 text-sm font-medium text-secondary transition-colors',
        'hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus',
        'data-[state=active]:bg-surface data-[state=active]:text-primary data-[state=active]:shadow-elevated',
        'disabled:pointer-events-none disabled:opacity-50',
        className,
      )}
      {...props}
    />
  );
});

const TabsContent = forwardRef<
  ElementRef<typeof TabsPrimitive.Content>,
  ComponentPropsWithoutRef<typeof TabsPrimitive.Content>
>(function TabsContent({ className, ...props }, ref) {
  return (
    <TabsPrimitive.Content
      ref={ref}
      className={cn(
        'mt-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus',
        className,
      )}
      {...props}
    />
  );
});

export const Tabs = Object.assign(TabsPrimitive.Root, {
  List: TabsList,
  Trigger: TabsTrigger,
  Content: TabsContent,
});
