import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import type { IAppSettings, ISettingsStore } from '@shared/domain';
import { ThemePreferenceSchema } from '@shared/contracts';

const DEFAULT_SETTINGS: IAppSettings = {
  theme: 'system',
};

/**
 * Atomic JSON settings store in Electron userData (write temp -> rename).
 */
export class JsonSettingsStore implements ISettingsStore {
  private readonly filePath: string;
  private cached: IAppSettings | null = null;

  public constructor(userDataDir: string) {
    this.filePath = join(userDataDir, 'settings.json');
  }

  public async getSettings(): Promise<IAppSettings> {
    if (this.cached) {
      return this.cached;
    }

    try {
      const raw = await readFile(this.filePath, 'utf-8');
      const parsed: unknown = JSON.parse(raw);
      if (typeof parsed === 'object' && parsed !== null && 'theme' in parsed) {
        const themeCheck = ThemePreferenceSchema.safeParse(
          (parsed as { theme: unknown }).theme,
        );
        if (themeCheck.success) {
          this.cached = { theme: themeCheck.data };
          return this.cached;
        }
      }
    } catch {
      // File may not exist on first launch; fall back to defaults.
    }

    this.cached = { ...DEFAULT_SETTINGS };
    return this.cached;
  }

  public async updateSettings(patch: Partial<IAppSettings>): Promise<IAppSettings> {
    const current = await this.getSettings();
    const next: IAppSettings = {
      ...current,
      ...patch,
    };

    const dir = dirname(this.filePath);
    await mkdir(dir, { recursive: true });
    const tempPath = `${this.filePath}.${process.pid}.${Date.now()}.tmp`;
    await writeFile(tempPath, JSON.stringify(next, null, 2), 'utf-8');
    await rename(tempPath, this.filePath);

    this.cached = next;
    return next;
  }
}
