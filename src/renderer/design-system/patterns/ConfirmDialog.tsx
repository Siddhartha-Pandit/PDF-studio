import type { ReactNode } from 'react';
import { Button, Dialog } from '@renderer/design-system/primitives';
import { t } from '@renderer/lib';

export interface IConfirmDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly title: string;
  readonly description: string;
  readonly confirmLabel?: string;
  readonly cancelLabel?: string;
  readonly onConfirm: () => void;
  readonly onCancel?: () => void;
  readonly extraActions?: ReactNode;
  readonly busy?: boolean;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  extraActions,
  busy = false,
}: IConfirmDialogProps): JSX.Element {
  const handleCancel = (): void => {
    onCancel?.();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <Dialog.Content size="sm" tone="strong">
        <Dialog.Header>
          <Dialog.Title>{title}</Dialog.Title>
          <Dialog.Description>{description}</Dialog.Description>
        </Dialog.Header>
        <Dialog.Footer>
          <Button variant="ghost" onClick={handleCancel} disabled={busy}>
            {cancelLabel ?? t('common.cancel')}
          </Button>
          {extraActions}
          <Button variant="primary" onClick={onConfirm} disabled={busy}>
            {confirmLabel ?? t('common.confirm')}
          </Button>
        </Dialog.Footer>
      </Dialog.Content>
    </Dialog>
  );
}
