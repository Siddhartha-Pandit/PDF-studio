export type ThemePreference = 'light' | 'dark' | 'system';

export type ResolvedTheme = 'light' | 'dark';

export interface IThemeState {
  readonly preference: ThemePreference;
  readonly resolvedTheme: ResolvedTheme;
}

export interface IAppSettings {
  readonly theme: ThemePreference;
}

export interface ISettingsStore {
  getSettings(): Promise<IAppSettings>;
  updateSettings(patch: Partial<IAppSettings>): Promise<IAppSettings>;
}
