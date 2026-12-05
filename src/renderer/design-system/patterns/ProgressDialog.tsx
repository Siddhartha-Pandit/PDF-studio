import { Button, Dialog, Spinner } from '@renderer/design-system/primitives';
import { t } from '@renderer/lib';

export interface IProgressDialogProps {
  readonly open: boolean;
  readonly title: string;
  readonly message?: string;
  /** Progress percentage between 0 and 100. Omit for indeterminate progress. */
  readonly progress?: number;
  readonly cancellable?: boolean;
  readonly cancelLabel?: string;
  readonly onCancel?: () => void;
}

export function ProgressDialog({
  open,
  title,
  message,
  progress,
  cancellable = true,
  cancelLabel,
  onCancel,
}: IProgressDialogProps): JSX.Element {
  const clamped =
    typeof progress === 'number' ? Math.max(0, Math.min(100, Math.round(progress))) : null;

  return (
    <Dialog open={open}>
      <Dialog.Content size="sm" showCloseButton={false}>
        <Dialog.Header>
          <div className="flex items-center gap-2.5">
            <Spinner size="sm" tone="accent" />
            <Dialog.Title>{title}</Dialog.Title>
          </div>
          {message ? <Dialog.Description>{message}</Dialog.Description> : null}
        </Dialog.Header>

        <div className="mt-4">
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={clamped ?? undefined}
            className="h-2 w-full overflow-hidden rounded-full bg-hover"
          >
            <div
              className="h-full rounded-full bg-accent transition-all"
              style={{ width: clamped !== null ? `${clamped}%` : '40%' }}
            />
          </div>
          {clamped !== null ? (
            <p className="mt-1.5 text-right text-xs font-medium text-secondary">{clamped}%</p>
          ) : null}
        </div>

        {cancellable && onCancel ? (
          <Dialog.Footer>
            <Button variant="secondary" size="sm" onClick={onCancel}>
              {cancelLabel ?? t('common.cancel')}
            </Button>
          </Dialog.Footer>
        ) : null}
      </Dialog.Content>
    </Dialog>
  );
}
