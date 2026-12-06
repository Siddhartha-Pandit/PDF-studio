import { BrowserWindow, dialog, ipcMain } from 'electron';
import {
  ApplyVisualSignatureInputSchema,
  BatesNumberingInputSchema,
  DecryptDocumentInputSchema,
  EncryptDocumentInputSchema,
  IPC_CHANNELS,
  InspectSecurityInputSchema,
  ListSignaturesInputSchema,
  RedactDocumentInputSchema,
  SanitizeDocumentInputSchema,
  SignDocumentInputSchema,
} from '@shared/contracts';
import { err, ok, type IAppError, type Result } from '@shared/domain';
import type { PdfSecurityService } from '@main/services/pdfSecurityService';
import type { PdfSignatureService } from '@main/services/pdfSignatureService';

function invalidPayload(cause: unknown): Result<never, IAppError> {
  return err({
    code: 'INVALID_PAYLOAD',
    message: 'Invalid security or signature payload.',
    cause,
  });
}

export interface ISecurityIpcDeps {
  readonly signatureService: PdfSignatureService;
  readonly securityService: PdfSecurityService;
}

export function registerSecurityIpc(deps: ISecurityIpcDeps): () => void {
  ipcMain.handle(IPC_CHANNELS.SECURITY_INSPECT, async (_event, raw: unknown) => {
    const parsed = InspectSecurityInputSchema.safeParse(raw);
    if (!parsed.success) return invalidPayload(parsed.error.flatten());
    return await deps.securityService.inspectSecurity(parsed.data);
  });

  ipcMain.handle(IPC_CHANNELS.SECURITY_LIST_SIGNATURES, async (_event, raw: unknown) => {
    const parsed = ListSignaturesInputSchema.safeParse(raw);
    if (!parsed.success) return invalidPayload(parsed.error.flatten());
    return await deps.signatureService.listSignatures(parsed.data.filePath);
  });

  ipcMain.handle(IPC_CHANNELS.SECURITY_VISUAL_SIGN, async (_event, raw: unknown) => {
    const parsed = ApplyVisualSignatureInputSchema.safeParse(raw);
    if (!parsed.success) return invalidPayload(parsed.error.flatten());
    return await deps.signatureService.applyVisualSignature(parsed.data);
  });

  ipcMain.handle(IPC_CHANNELS.SECURITY_SIGN, async (_event, raw: unknown) => {
    const parsed = SignDocumentInputSchema.safeParse(raw);
    if (!parsed.success) return invalidPayload(parsed.error.flatten());
    return await deps.signatureService.signDocument(parsed.data);
  });

  ipcMain.handle(IPC_CHANNELS.SECURITY_PICK_CERT, async (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    const result = win
      ? await dialog.showOpenDialog(win, {
          title: 'Select X.509 Certificate (.pfx / .p12)',
          filters: [{ name: 'PKCS#12 Certificate', extensions: ['pfx', 'p12'] }],
          properties: ['openFile'],
        })
      : await dialog.showOpenDialog({
          title: 'Select X.509 Certificate (.pfx / .p12)',
          filters: [{ name: 'PKCS#12 Certificate', extensions: ['pfx', 'p12'] }],
          properties: ['openFile'],
        });
    if (result.canceled || result.filePaths.length === 0) {
      return ok(null);
    }
    return ok(result.filePaths[0] ?? null);
  });

  ipcMain.handle(IPC_CHANNELS.SECURITY_ENCRYPT, async (_event, raw: unknown) => {
    const parsed = EncryptDocumentInputSchema.safeParse(raw);
    if (!parsed.success) return invalidPayload(parsed.error.flatten());
    return await deps.securityService.encryptDocument(parsed.data);
  });

  ipcMain.handle(IPC_CHANNELS.SECURITY_DECRYPT, async (_event, raw: unknown) => {
    const parsed = DecryptDocumentInputSchema.safeParse(raw);
    if (!parsed.success) return invalidPayload(parsed.error.flatten());
    return await deps.securityService.decryptDocument(parsed.data);
  });

  ipcMain.handle(IPC_CHANNELS.SECURITY_REDACT, async (_event, raw: unknown) => {
    const parsed = RedactDocumentInputSchema.safeParse(raw);
    if (!parsed.success) return invalidPayload(parsed.error.flatten());
    return await deps.securityService.redactDocument(parsed.data);
  });

  ipcMain.handle(IPC_CHANNELS.SECURITY_SANITIZE, async (_event, raw: unknown) => {
    const parsed = SanitizeDocumentInputSchema.safeParse(raw);
    if (!parsed.success) return invalidPayload(parsed.error.flatten());
    return await deps.securityService.sanitizeDocument(parsed.data);
  });

  ipcMain.handle(IPC_CHANNELS.SECURITY_BATES, async (_event, raw: unknown) => {
    const parsed = BatesNumberingInputSchema.safeParse(raw);
    if (!parsed.success) return invalidPayload(parsed.error.flatten());
    return await deps.securityService.applyBatesNumbering(parsed.data);
  });

  return () => {
    ipcMain.removeHandler(IPC_CHANNELS.SECURITY_INSPECT);
    ipcMain.removeHandler(IPC_CHANNELS.SECURITY_LIST_SIGNATURES);
    ipcMain.removeHandler(IPC_CHANNELS.SECURITY_VISUAL_SIGN);
    ipcMain.removeHandler(IPC_CHANNELS.SECURITY_SIGN);
    ipcMain.removeHandler(IPC_CHANNELS.SECURITY_PICK_CERT);
    ipcMain.removeHandler(IPC_CHANNELS.SECURITY_ENCRYPT);
    ipcMain.removeHandler(IPC_CHANNELS.SECURITY_DECRYPT);
    ipcMain.removeHandler(IPC_CHANNELS.SECURITY_REDACT);
    ipcMain.removeHandler(IPC_CHANNELS.SECURITY_SANITIZE);
    ipcMain.removeHandler(IPC_CHANNELS.SECURITY_BATES);
  };
}
