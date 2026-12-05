import { ArrowLeft, Wrench } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Button } from '@renderer/design-system/primitives/Button';
import { Select } from '@renderer/design-system/primitives/Select';
import { t } from '@renderer/lib';
import { ScreenState, type ScreenViewStatus } from './ScreenState';
import { Toolbar } from './Toolbar';

export interface IToolWorkspaceProps {
  readonly title: string;
  readonly subtitle?: string;
  readonly onBack?: () => void;
  readonly actions?: ReactNode;
  readonly loadingVariant?: 'pages' | 'grid' | 'list';
  readonly emptyTitle?: string;
  readonly emptyDescription?: string;
  readonly children: ReactNode;
}

/**
 * Shared layout shell for tool and extra screens with built-in Ready / Empty /
 * Loading (Skeleton) / Error (Corrupt or Wrong Password) state previewing.
 */
export function ToolWorkspace({
  title,
  subtitle,
  onBack,
  actions,
  loadingVariant = 'grid',
  emptyTitle = 'Nothing here yet',
  emptyDescription = 'Add or select a PDF file to use this tool.',
  children,
}: IToolWorkspaceProps): JSX.Element {
  const [previewState, setPreviewState] = useState<'ready' | 'empty' | 'loading' | 'corrupt' | 'password'>('ready');

  const screenStatus: ScreenViewStatus =
    previewState === 'corrupt' || previewState === 'password' ? 'error' : previewState;

  const errorInfo =
    previewState === 'password'
      ? {
          title: t('error.password.title'),
          message: t('error.password.message'),
          code: 'ERR_PDF_ENCRYPTED',
          onRetry: () => setPreviewState('ready'),
        }
      : {
          title: t('error.corrupt.title'),
          message: t('error.corrupt.message'),
          code: 'ERR_PDF_CORRUPT',
          onRetry: () => setPreviewState('ready'),
        };

  return (
    <div className="flex min-h-0 flex-1 flex-col bg-app text-primary">
      <Toolbar label={`${title} toolbar`} className="justify-between bg-panel">
        <Toolbar.Group label="Navigation">
          {onBack ? (
            <Button
              size="sm"
              variant="ghost"
              leadingIcon={<ArrowLeft size={14} />}
              onClick={onBack}
            >
              Viewer
            </Button>
          ) : null}
          <div className="px-1">
            <h1 className="text-sm font-semibold text-primary">{title}</h1>
            {subtitle ? <p className="text-xs text-muted">{subtitle}</p> : null}
          </div>
        </Toolbar.Group>

        <Toolbar.Group label="Actions and state">
          {actions}
          <Select
            value={previewState}
            onValueChange={(value) =>
              setPreviewState(value as 'ready' | 'empty' | 'loading' | 'corrupt' | 'password')
            }
          >
            <Select.Trigger aria-label={`${title} state`} size="sm" className="w-40">
              <Select.Value />
            </Select.Trigger>
            <Select.Content>
              <Select.Item value="ready">State: Ready</Select.Item>
              <Select.Item value="loading">State: Loading</Select.Item>
              <Select.Item value="empty">State: Empty</Select.Item>
              <Select.Item value="corrupt">Error: Corrupt PDF</Select.Item>
              <Select.Item value="password">Error: Wrong Password</Select.Item>
            </Select.Content>
          </Select>
        </Toolbar.Group>
      </Toolbar>

      <div className="flex-1 overflow-auto p-6">
        <ScreenState
          status={screenStatus}
          loadingVariant={loadingVariant}
          empty={{
            icon: <Wrench size={20} />,
            title: emptyTitle,
            description: emptyDescription,
            action: (
              <Button variant="primary" size="sm" onClick={() => setPreviewState('ready')}>
                Load Sample Data
              </Button>
            ),
          }}
          error={errorInfo}
        >
          {children}
        </ScreenState>
      </div>
    </div>
  );
}
