import { ipcMain } from 'electron';
import {
  AddFormFieldInputSchema,
  DeleteFormFieldInputSchema,
  FlattenFormInputSchema,
  IPC_CHANNELS,
  ListFormFieldsInputSchema,
  SetFormFieldInputSchema,
} from '@shared/contracts';
import { err, type IAppError, type Result } from '@shared/domain';
import type { PdfFormService } from '@main/services/pdfFormService';

function invalidPayload(cause: unknown): Result<never, IAppError> {
  return err({
    code: 'INVALID_PAYLOAD',
    message: 'Invalid form payload.',
    cause,
  });
}

export function registerFormsIpc(formService: PdfFormService): () => void {
  ipcMain.handle(IPC_CHANNELS.FORMS_LIST, async (_event, raw: unknown) => {
    const parsed = ListFormFieldsInputSchema.safeParse(raw);
    if (!parsed.success) return invalidPayload(parsed.error.flatten());
    return await formService.listFields(parsed.data);
  });

  ipcMain.handle(IPC_CHANNELS.FORMS_SET_FIELD, async (_event, raw: unknown) => {
    const parsed = SetFormFieldInputSchema.safeParse(raw);
    if (!parsed.success) return invalidPayload(parsed.error.flatten());
    return await formService.setFieldValue(parsed.data);
  });

  ipcMain.handle(IPC_CHANNELS.FORMS_ADD_FIELD, async (_event, raw: unknown) => {
    const parsed = AddFormFieldInputSchema.safeParse(raw);
    if (!parsed.success) return invalidPayload(parsed.error.flatten());
    return await formService.addField(parsed.data);
  });

  ipcMain.handle(IPC_CHANNELS.FORMS_DELETE_FIELD, async (_event, raw: unknown) => {
    const parsed = DeleteFormFieldInputSchema.safeParse(raw);
    if (!parsed.success) return invalidPayload(parsed.error.flatten());
    return await formService.deleteField(parsed.data);
  });

  ipcMain.handle(IPC_CHANNELS.FORMS_FLATTEN, async (_event, raw: unknown) => {
    const parsed = FlattenFormInputSchema.safeParse(raw);
    if (!parsed.success) return invalidPayload(parsed.error.flatten());
    return await formService.flattenForm(parsed.data);
  });

  return () => {
    ipcMain.removeHandler(IPC_CHANNELS.FORMS_LIST);
    ipcMain.removeHandler(IPC_CHANNELS.FORMS_SET_FIELD);
    ipcMain.removeHandler(IPC_CHANNELS.FORMS_ADD_FIELD);
    ipcMain.removeHandler(IPC_CHANNELS.FORMS_DELETE_FIELD);
    ipcMain.removeHandler(IPC_CHANNELS.FORMS_FLATTEN);
  };
}
