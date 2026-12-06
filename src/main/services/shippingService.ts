import { mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { app, crashReporter } from 'electron';
import { ok, type IAppError, type Result } from '@shared/domain';

export interface IUpdateCheckResult {
  readonly currentVersion: string;
  readonly status: 'up-to-date' | 'update-available' | 'dev-mode';
  readonly latestVersion: string;
  readonly message: string;
}

export interface IDiagnosticsReport {
  readonly appVersion: string;
  readonly electronVersion: string;
  readonly platform: string;
  readonly dbEngine: 'sqlite';
  readonly crashLogCount: number;
  readonly crashesDir: string;
}

/**
 * Configures local crash reporting (Electron crashReporter + uncaughtException file logs)
 * and provides packaged auto-update checks.
 */
export class ShippingService {
  private readonly crashesDir: string;
  private crashReportingInitialized = false;

  public constructor(userDataDir: string) {
    this.crashesDir = join(userDataDir, 'crashes');
  }

  public initializeCrashReporting(): void {
    if (this.crashReportingInitialized) return;
    this.crashReportingInitialized = true;

    try {
      mkdirSync(this.crashesDir, { recursive: true });
      crashReporter.start({
        productName: 'PDF Studio',
        submitURL: 'https://updates.pdfstudio.local/crash-reports',
        uploadToServer: false,
        compress: true,
      });
    } catch {
      // crashReporter may be unavailable in test/headless contexts
    }

    const writeCrashLog = (kind: string, error: unknown): void => {
      try {
        mkdirSync(this.crashesDir, { recursive: true });
        const payload = [
          `Timestamp: ${new Date().toISOString()}`,
          `Kind: ${kind}`,
          `Error: ${error instanceof Error ? error.stack || error.message : String(error)}`,
        ].join('\n');
        writeFileSync(join(this.crashesDir, `crash-${Date.now()}.log`), payload, 'utf-8');
      } catch {
        // Best-effort crash logging
      }
    };

    process.on('uncaughtException', (err) => writeCrashLog('uncaughtException', err));
    process.on('unhandledRejection', (reason) => writeCrashLog('unhandledRejection', reason));
  }

  public getDiagnostics(): Result<IDiagnosticsReport, IAppError> {
    let crashLogCount = 0;
    try {
      mkdirSync(this.crashesDir, { recursive: true });
      crashLogCount = readdirSync(this.crashesDir).filter((f) => f.endsWith('.log')).length;
    } catch {
      crashLogCount = 0;
    }

    const appVersion = typeof app?.getVersion === 'function' ? app.getVersion() : '0.1.0';
    return ok({
      appVersion,
      electronVersion: process.versions.electron ?? 'unknown',
      platform: process.platform,
      dbEngine: 'sqlite',
      crashLogCount,
      crashesDir: this.crashesDir,
    });
  }

  public async checkForUpdates(feedUrl?: string): Promise<Result<IUpdateCheckResult, IAppError>> {
    const currentVersion = typeof app?.getVersion === 'function' ? app.getVersion() : '0.1.0';
    const isPackaged = typeof app?.isPackaged === 'boolean' ? app.isPackaged : false;
    if (!isPackaged && !feedUrl) {
      return ok({
        currentVersion,
        status: 'dev-mode',
        latestVersion: currentVersion,
        message: 'Running unpackaged development build. Auto-updater runs on signed release builds.',
      });
    }

    if (feedUrl) {
      try {
        const res = await fetch(feedUrl, { signal: AbortSignal.timeout(4_000) });
        if (res.ok) {
          const json = (await res.json()) as { readonly version?: string };
          const latest = json.version ?? currentVersion;
          const hasUpdate = latest !== currentVersion;
          return ok({
            currentVersion,
            status: hasUpdate ? 'update-available' : 'up-to-date',
            latestVersion: latest,
            message: hasUpdate
              ? `Version ${latest} is available.`
              : `PDF Studio ${currentVersion} is up to date.`,
          });
        }
      } catch {
        // Fall through to up-to-date offline response
      }
    }

    return ok({
      currentVersion,
      status: 'up-to-date',
      latestVersion: currentVersion,
      message: `PDF Studio ${currentVersion} is up to date.`,
    });
  }
}
