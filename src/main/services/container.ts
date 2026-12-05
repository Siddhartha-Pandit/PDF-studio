import { app } from 'electron';
import type { ISettingsStore } from '@shared/domain';
import { JsonSettingsStore } from './settingsStore';
import { ThemeService } from './themeService';

export interface IMainContainer {
  readonly settingsStore: ISettingsStore;
  readonly themeService: ThemeService;
}

/**
 * Main-process composition root (CLAUDE.md section 5).
 */
export function createMainContainer(): IMainContainer {
  const settingsStore = new JsonSettingsStore(app.getPath('userData'));
  const themeService = new ThemeService(settingsStore);

  return {
    settingsStore,
    themeService,
  };
}
