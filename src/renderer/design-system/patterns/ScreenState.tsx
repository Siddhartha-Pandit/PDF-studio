import type { ReactNode } from 'react';
import { Skeleton } from '@renderer/design-system/primitives';
import { cn } from '@renderer/lib';
import { EmptyState } from './EmptyState';
import { ErrorState } from './ErrorState';

export type ScreenViewStatus = 'ready' | 'empty' | 'loading' | 'error';

export interface IScreenErrorInfo {
  readonly title: string;
  readonly message: string;
  readonly code?: string;
  readonly retryLabel?: string;
  readonly onRetry?: () => void;
  readonly actions?: ReactNode;
}

export interface IScreenEmptyInfo {
  readonly icon?: ReactNode;
  readonly title: string;
  readonly description?: string;
  readonly action?: ReactNode;
}

export interface IScreenStateProps {
  readonly status: ScreenViewStatus;
  readonly loadingVariant?: 'pages' | 'grid' | 'list';
  readonly empty?: IScreenEmptyInfo;
  readonly error?: IScreenErrorInfo;
  readonly className?: string;
  readonly children: ReactNode;
}

/**
 * Standardizes Ready, Empty, Loading (Skeleton pages/grid/list), and Error
 * (corrupt file, wrong password) states across every screen.
 */
export function ScreenState({
  status,
  loadingVariant = 'pages',
  empty,
  error,
  className,
  children,
}: IScreenStateProps): JSX.Element {
  if (status === 'loading') {
    return (
      <div
        role="status"
        aria-label="Loading content"
        className={cn('flex flex-1 flex-col gap-4 p-6', className)}
      >
        {loadingVariant === 'pages' ? (
          <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
            <Skeleton variant="panel" className="h-[420px] w-full" />
            <Skeleton variant="panel" className="h-[420px] w-full" />
          </div>
        ) : null}
        {loadingVariant === 'grid' ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }, (_, idx) => (
              <Skeleton key={idx} variant="panel" className="h-28 w-full" />
            ))}
          </div>
        ) : null}
        {loadingVariant === 'list' ? (
          <div className="space-y-2.5">
            {Array.from({ length: 6 }, (_, idx) => (
              <Skeleton key={idx} variant="rect" className="h-12 w-full" />
            ))}
          </div>
        ) : null}
      </div>
    );
  }

  if (status === 'empty' && empty) {
    return (
      <div className={cn('flex flex-1 items-center justify-center p-6', className)}>
        <EmptyState
          icon={empty.icon}
          title={empty.title}
          description={empty.description}
          action={empty.action}
          className="w-full max-w-md"
        />
      </div>
    );
  }

  if (status === 'error' && error) {
    return (
      <div className={cn('flex flex-1 items-center justify-center p-6', className)}>
        <ErrorState
          title={error.title}
          message={error.message}
          code={error.code}
          retryLabel={error.retryLabel}
          onRetry={error.onRetry}
          actions={error.actions}
          className="w-full max-w-md"
        />
      </div>
    );
  }

  return <>{children}</>;
}
