import type { IAppError, Result, ThemePreference } from '@shared/domain';
import type { AppInfoPayload } from './app.contract';
import type { ThemeStatePayload } from './theme.contract';

export interface IPdfStudioApi {
  readonly theme: {
    get(): Promise<Result<ThemeStatePayload, IAppError>>;
    set(preference: ThemePreference): Promise<Result<ThemeStatePayload, IAppError>>;
    onChanged(listener: (state: ThemeStatePayload) => void): () => void;
  };
  readonly app: {
    getInfo(): Promise<Result<AppInfoPayload, IAppError>>;
  };
}
