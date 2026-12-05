import { AppShell } from './AppShell';
import { AppProviders } from './providers';

export function App(): JSX.Element {
  return (
    <AppProviders>
      <AppShell />
    </AppProviders>
  );
}
