import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { app, dialog, type OpenDialogReturnValue, type SaveDialogReturnValue } from 'electron';

interface IQaOpenEntry {
  readonly canceled?: boolean;
  readonly filePaths: readonly string[];
}

interface IQaSaveEntry {
  readonly canceled?: boolean;
  readonly filePath: string;
}

interface IQaDialogState {
  openQueue?: IQaOpenEntry[];
  saveQueue?: IQaSaveEntry[];
}

function readState(stateFile: string): IQaDialogState {
  if (!existsSync(stateFile)) {
    return {};
  }
  try {
    const raw = readFileSync(stateFile, 'utf-8');
    return JSON.parse(raw) as IQaDialogState;
  } catch {
    return {};
  }
}

function writeState(stateFile: string, state: IQaDialogState): void {
  writeFileSync(stateFile, JSON.stringify(state, null, 2), 'utf-8');
}

function consumeOpenEntry(): OpenDialogReturnValue | null {
  const stateFile = process.env['PDF_STUDIO_QA_DIALOG_FILE'];
  if (stateFile) {
    const state = readState(stateFile);
    if (Array.isArray(state.openQueue) && state.openQueue.length > 0) {
      const next = state.openQueue.shift();
      writeState(stateFile, state);
      if (next) {
        return {
          canceled: Boolean(next.canceled),
          filePaths: [...next.filePaths],
        };
      }
    }
  }

  const fallback = process.env['PDF_STUDIO_QA_OPEN_PATHS'];
  if (fallback) {
    const paths = fallback
      .split('|')
      .map((s) => s.trim())
      .filter(Boolean);
    return {
      canceled: paths.length === 0,
      filePaths: paths,
    };
  }
  return null;
}

function consumeSaveEntry(): SaveDialogReturnValue | null {
  const stateFile = process.env['PDF_STUDIO_QA_DIALOG_FILE'];
  if (stateFile) {
    const state = readState(stateFile);
    if (Array.isArray(state.saveQueue) && state.saveQueue.length > 0) {
      const next = state.saveQueue.shift();
      writeState(stateFile, state);
      if (next) {
        return {
          canceled: Boolean(next.canceled),
          filePath: next.filePath,
        };
      }
    }
  }

  const fallback = process.env['PDF_STUDIO_QA_SAVE_PATH'];
  if (fallback) {
    return {
      canceled: false,
      filePath: fallback,
    };
  }
  return null;
}

/**
 * Configures isolated test-only userData path before Electron app readiness.
 */
export function configureQaEnvironmentBeforeReady(): void {
  const customUserData = process.env['PDF_STUDIO_QA_USER_DATA'];
  if (customUserData && customUserData.trim().length > 0) {
    app.setPath('userData', customUserData);
  }
}

/**
 * Installs test-only OS open/save dialog stubs when PDF_STUDIO_QA_DIALOG_STUB=1.
 * Production launches never enable this code path.
 */
export function configureQaDialogStub(): void {
  if (process.env['PDF_STUDIO_QA_DIALOG_STUB'] !== '1') {
    return;
  }

  const originalShowOpen = dialog.showOpenDialog.bind(dialog);
  const originalShowSave = dialog.showSaveDialog.bind(dialog);

  const stubOpen: typeof dialog.showOpenDialog = async (
    ...args: Parameters<typeof dialog.showOpenDialog>
  ) => {
    const next = consumeOpenEntry();
    if (next) {
      return next;
    }
    return await originalShowOpen(...args);
  };

  const stubSave: typeof dialog.showSaveDialog = async (
    ...args: Parameters<typeof dialog.showSaveDialog>
  ) => {
    const next = consumeSaveEntry();
    if (next) {
      return next;
    }
    return await originalShowSave(...args);
  };

  dialog.showOpenDialog = stubOpen;
  dialog.showSaveDialog = stubSave;
}
