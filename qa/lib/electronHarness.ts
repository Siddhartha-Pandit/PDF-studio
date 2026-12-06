import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { _electron as electron, type ElectronApplication, type Page } from '@playwright/test';

export const QA_ROOT = resolve('qa');
export const FIXTURES_DIR = join(QA_ROOT, 'fixtures');
export const EVIDENCE_DIR = join(QA_ROOT, 'evidence');
export const TRACES_DIR = join(EVIDENCE_DIR, 'traces');
export const VIDEOS_DIR = join(EVIDENCE_DIR, 'videos');
export const REPORTS_DIR = join(QA_ROOT, 'reports');
export const MAIN_BUNDLE_PATH = resolve('out/main/index.js');

export interface ILaunchOptions {
  readonly userDataDir?: string;
  readonly keepUserData?: boolean;
  readonly cliArgs?: readonly string[];
  readonly multiInstance?: boolean;
  readonly env?: Readonly<Record<string, string>>;
}

export interface ILaunchedStudio {
  readonly electronApp: ElectronApplication;
  readonly page: Page;
  readonly userDataDir: string;
  readonly dialogStateFile: string;
  readonly consoleErrors: string[];
  readonly pageErrors: string[];
  queueOpenDialog: (filePaths: readonly string[], canceled?: boolean) => void;
  queueSaveDialog: (filePath: string, canceled?: boolean) => void;
  setTheme: (theme: 'light' | 'dark') => Promise<void>;
  screenshotEvidence: (section: string, testId: string, theme: 'light' | 'dark') => Promise<string>;
  close: (traceName?: string) => Promise<{ consoleErrors: string[]; pageErrors: string[] }>;
}

interface IDialogStateJson {
  openQueue: Array<{ canceled?: boolean; filePaths: string[] }>;
  saveQueue: Array<{ canceled?: boolean; filePath: string }>;
}

function readDialogFile(path: string): IDialogStateJson {
  if (!existsSync(path)) {
    return { openQueue: [], saveQueue: [] };
  }
  try {
    const parsed = JSON.parse(readFileSync(path, 'utf-8')) as Partial<IDialogStateJson>;
    return {
      openQueue: Array.isArray(parsed.openQueue) ? parsed.openQueue : [],
      saveQueue: Array.isArray(parsed.saveQueue) ? parsed.saveQueue : [],
    };
  } catch {
    return { openQueue: [], saveQueue: [] };
  }
}

function writeDialogFile(path: string, state: IDialogStateJson): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(state, null, 2), 'utf-8');
}

export async function launchPdfStudio(options: ILaunchOptions = {}): Promise<ILaunchedStudio> {
  if (!existsSync(MAIN_BUNDLE_PATH)) {
    throw new Error(`Missing built main bundle at ${MAIN_BUNDLE_PATH}. Run npm run build first.`);
  }

  mkdirSync(EVIDENCE_DIR, { recursive: true });
  mkdirSync(TRACES_DIR, { recursive: true });
  mkdirSync(VIDEOS_DIR, { recursive: true });
  mkdirSync(REPORTS_DIR, { recursive: true });

  const userDataDir =
    options.userDataDir ?? join(QA_ROOT, '.tmp-userdata', `run-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`);

  if (!options.keepUserData && existsSync(userDataDir)) {
    rmSync(userDataDir, { recursive: true, force: true });
  }
  mkdirSync(userDataDir, { recursive: true });

  const dialogStateFile = join(userDataDir, 'qa-dialogs.json');
  writeDialogFile(dialogStateFile, { openQueue: [], saveQueue: [] });

  const launchEnv: Record<string, string> = {};
  for (const [k, v] of Object.entries(process.env)) {
    if (v !== undefined && k !== 'ELECTRON_RUN_AS_NODE') {
      launchEnv[k] = v;
    }
  }
  launchEnv['PDF_STUDIO_QA_USER_DATA'] = userDataDir;
  launchEnv['PDF_STUDIO_QA_DIALOG_STUB'] = '1';
  launchEnv['PDF_STUDIO_QA_DIALOG_FILE'] = dialogStateFile;
  if (options.multiInstance) {
    launchEnv['PDF_STUDIO_QA_MULTI_INSTANCE'] = '1';
  }
  if (options.env) {
    for (const [k, v] of Object.entries(options.env)) {
      launchEnv[k] = v;
    }
  }

  const electronApp = await electron.launch({
    args: [MAIN_BUNDLE_PATH, ...(options.cliArgs ?? [])],
    env: launchEnv,
    recordVideo: { dir: VIDEOS_DIR, size: { width: 1280, height: 820 } },
  });

  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];

  const context = electronApp.context();
  await context.tracing.start({ screenshots: true, snapshots: true, sources: true });

  const page = await electronApp.firstWindow();
  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err instanceof Error ? err.stack || err.message : String(err));
  });

  await page.waitForLoadState('domcontentloaded');
  await page.waitForSelector('button', { timeout: 15_000 });

  return {
    electronApp,
    page,
    userDataDir,
    dialogStateFile,
    consoleErrors,
    pageErrors,
    queueOpenDialog(filePaths: readonly string[], canceled = false): void {
      const state = readDialogFile(dialogStateFile);
      state.openQueue.push({ canceled, filePaths: [...filePaths] });
      writeDialogFile(dialogStateFile, state);
    },
    queueSaveDialog(filePath: string, canceled = false): void {
      const state = readDialogFile(dialogStateFile);
      state.saveQueue.push({ canceled, filePath });
      writeDialogFile(dialogStateFile, state);
    },
    async setTheme(theme: 'light' | 'dark'): Promise<void> {
      await page.evaluate(async (targetTheme: 'light' | 'dark') => {
        const api = (window as unknown as { pdfStudio?: { theme?: { setPreference: (t: string) => Promise<unknown> } } })
          .pdfStudio;
        if (api?.theme?.setPreference) {
          await api.theme.setPreference(targetTheme);
        }
        window.localStorage.setItem('pdf-studio:theme', targetTheme);
        document.documentElement.setAttribute('data-theme', targetTheme);
      }, theme);
      await page.waitForTimeout(150);
    },
    async screenshotEvidence(section: string, testId: string, theme: 'light' | 'dark'): Promise<string> {
      const outPath = join(EVIDENCE_DIR, `${section}-${testId}-${theme}.png`);
      await page.screenshot({ path: outPath });
      return outPath;
    },
    async close(traceName?: string): Promise<{ consoleErrors: string[]; pageErrors: string[] }> {
      if (traceName) {
        const tracePath = join(TRACES_DIR, `${traceName}.zip`);
        await context.tracing.stop({ path: tracePath }).catch(() => undefined);
      } else {
        await context.tracing.stop().catch(() => undefined);
      }
      await electronApp.close();
      return {
        consoleErrors: [...consoleErrors],
        pageErrors: [...pageErrors],
      };
    },
  };
}
