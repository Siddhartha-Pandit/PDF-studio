import { extname, join } from 'node:path';
import { app, BrowserWindow, session } from 'electron';
import { IPC_CHANNELS } from '@shared/contracts';
import { registerAllIpc } from './ipc';
import { createMainContainer } from './services/container';
import { configureQaDialogStub, configureQaEnvironmentBeforeReady } from './utils/qaDialogStub';

configureQaEnvironmentBeforeReady();

let cleanupIpc: (() => void) | null = null;
let shutdownWorkers: (() => void) | null = null;
const pendingOpenPaths: string[] = [];

function extractPdfArgs(argv: readonly string[]): string[] {
  return argv.filter((arg) => !arg.startsWith('-') && extname(arg).toLowerCase() === '.pdf');
}

function enqueueOrDispatchOpenPath(filePath: string): void {
  const existingWindow = BrowserWindow.getAllWindows().find((win) => !win.isDestroyed());
  if (existingWindow && !existingWindow.webContents.isLoading()) {
    existingWindow.webContents.send(IPC_CHANNELS.DOCUMENT_OPENED_FROM_OS, filePath);
    if (existingWindow.isMinimized()) existingWindow.restore();
    existingWindow.focus();
    return;
  }
  pendingOpenPaths.push(filePath);
}

for (const initialPdf of extractPdfArgs(process.argv.slice(1))) {
  pendingOpenPaths.push(initialPdf);
}

const allowMultiInstance = process.env['PDF_STUDIO_QA_MULTI_INSTANCE'] === '1';
const gotSingleInstanceLock = allowMultiInstance ? true : app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else if (!allowMultiInstance) {
  app.on('second-instance', (_event, commandLine) => {
    for (const pdfPath of extractPdfArgs(commandLine.slice(1))) {
      enqueueOrDispatchOpenPath(pdfPath);
    }
    const win = BrowserWindow.getAllWindows()[0];
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });
}

app.on('open-file', (event, filePath) => {
  event.preventDefault();
  if (extname(filePath).toLowerCase() === '.pdf') {
    enqueueOrDispatchOpenPath(filePath);
  }
});

function createMainWindow(): BrowserWindow {
  const mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 800,
    minHeight: 560,
    show: false,
    title: 'PDF Studio',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  // Prevent arbitrary navigation or popup windows from PDF or web content.
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (event, url) => {
    const allowedOrigin = process.env['ELECTRON_RENDERER_URL'];
    if (allowedOrigin && url.startsWith(allowedOrigin)) {
      return;
    }
    if (url.startsWith('file://')) {
      return;
    }
    event.preventDefault();
  });

  const rendererUrl = process.env['ELECTRON_RENDERER_URL'];
  if (rendererUrl) {
    void mainWindow.loadURL(rendererUrl);
  } else {
    void mainWindow.loadFile(join(__dirname, '../renderer/index.html'));
  }

  return mainWindow;
}

function configureContentSecurityPolicy(): void {
  const isDev = Boolean(process.env['ELECTRON_RENDERER_URL']);
  const scriptSrc = isDev ? "'self' 'unsafe-inline'" : "'self'";
  const connectSrc = isDev ? "'self' ws: http:" : "'self'";

  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    callback({
      responseHeaders: {
        ...details.responseHeaders,
        'Content-Security-Policy': [
          `default-src 'self'; script-src ${scriptSrc}; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src ${connectSrc}; object-src 'none'; base-uri 'self';`,
        ],
      },
    });
  });
}

void app.whenReady().then(async () => {
  configureContentSecurityPolicy();
  configureQaDialogStub();

  const container = createMainContainer();
  container.shippingService.initializeCrashReporting();
  await container.themeService.initialize();
  await container.pluginHostService.initialize();
  shutdownWorkers = () => container.workerManager.shutdownAll();
  cleanupIpc = registerAllIpc(container, () => {
    const copy = [...pendingOpenPaths];
    pendingOpenPaths.length = 0;
    return copy;
  });

  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    shutdownWorkers?.();
    cleanupIpc?.();
    app.quit();
  }
});
