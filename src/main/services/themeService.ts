import { nativeTheme } from 'electron';
import type {
  ISettingsStore,
  IThemeState,
  ResolvedTheme,
  ThemePreference,
} from '@shared/domain';

export type ThemeChangedCallback = (state: IThemeState) => void;

export class ThemeService {
  private readonly settingsStore: ISettingsStore;
  private currentPreference: ThemePreference = 'system';

  public constructor(settingsStore: ISettingsStore) {
    this.settingsStore = settingsStore;
  }

  public async initialize(): Promise<IThemeState> {
    const settings = await this.settingsStore.getSettings();
    this.applyNativeTheme(settings.theme);
    return this.getState();
  }

  public getState(): IThemeState {
    return {
      preference: this.currentPreference,
      resolvedTheme: this.resolveTheme(),
    };
  }

  public async setPreference(preference: ThemePreference): Promise<IThemeState> {
    this.applyNativeTheme(preference);
    await this.settingsStore.updateSettings({ theme: preference });
    return this.getState();
  }

  public onNativeThemeUpdated(callback: ThemeChangedCallback): () => void {
    const handler = (): void => {
      if (this.currentPreference === 'system') {
        callback(this.getState());
      }
    };
    nativeTheme.on('updated', handler);
    return () => {
      nativeTheme.removeListener('updated', handler);
    };
  }

  private applyNativeTheme(preference: ThemePreference): void {
    this.currentPreference = preference;
    nativeTheme.themeSource = preference;
  }

  private resolveTheme(): ResolvedTheme {
    if (this.currentPreference === 'light' || this.currentPreference === 'dark') {
      return this.currentPreference;
    }
    return nativeTheme.shouldUseDarkColors ? 'dark' : 'light';
  }
}
