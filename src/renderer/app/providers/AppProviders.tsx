import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import {
  CommandStack,
  ModeController,
  shortcutRegistry,
  toolRegistry,
  type IModeController,
  type IToolRegistry,
  type ShortcutRegistry,
} from '@shared/domain';
import { Tooltip } from '@renderer/design-system/primitives';
import { ThemeProvider } from './ThemeProvider';

export interface IRendererServices {
  readonly modeController: IModeController;
  readonly commandStack: CommandStack;
  readonly toolRegistry: IToolRegistry;
  readonly shortcutRegistry: ShortcutRegistry;
}

const RendererServicesContext = createContext<IRendererServices | null>(null);

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: false,
      refetchOnWindowFocus: false,
    },
  },
});

export interface IAppProvidersProps {
  readonly children: ReactNode;
  readonly services?: IRendererServices;
}

/**
 * Renderer composition root (CLAUDE.md section 5).
 */
export function AppProviders({ children, services }: IAppProvidersProps): JSX.Element {
  const resolvedServices = useMemo<IRendererServices>(() => {
    if (services) {
      return services;
    }
    const modeController = new ModeController();
    return {
      modeController,
      commandStack: new CommandStack(modeController),
      toolRegistry,
      shortcutRegistry,
    };
  }, [services]);

  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <RendererServicesContext.Provider value={resolvedServices}>
          <Tooltip.Provider delayDuration={300}>{children}</Tooltip.Provider>
        </RendererServicesContext.Provider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export function useRendererServices(): IRendererServices {
  const ctx = useContext(RendererServicesContext);
  if (!ctx) {
    throw new Error('useRendererServices must be used within AppProviders.');
  }
  return ctx;
}
