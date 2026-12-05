import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ok } from '@shared/domain';
import { ThemeProvider, useTheme } from './ThemeProvider';

function ThemeProbe(): JSX.Element {
  const { preference, resolvedTheme, setTheme } = useTheme();
  return (
    <div>
      <span data-testid="pref">{preference}</span>
      <span data-testid="resolved">{resolvedTheme}</span>
      <button type="button" onClick={() => void setTheme('dark')}>
        Set Dark
      </button>
      <button type="button" onClick={() => void setTheme('light')}>
        Set Light
      </button>
    </div>
  );
}

describe('ThemeProvider', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
  });

  it('sets data-theme on html and persists selection', async () => {
    const user = userEvent.setup();
    render(
      <ThemeProvider defaultPreference="light">
        <ThemeProbe />
      </ThemeProvider>,
    );

    expect(document.documentElement.getAttribute('data-theme')).toBe('light');

    await user.click(screen.getByText('Set Dark'));

    expect(screen.getByTestId('pref')).toHaveTextContent('dark');
    expect(screen.getByTestId('resolved')).toHaveTextContent('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(window.localStorage.getItem('pdf-studio:theme')).toBe('dark');
  });

  it('syncs with Electron theme IPC when available', async () => {
    const setMock = vi.fn(async (preference: 'light' | 'dark' | 'system') =>
      ok({
        preference,
        resolvedTheme: preference === 'dark' ? ('dark' as const) : ('light' as const),
      }),
    );

    Object.defineProperty(window, 'pdfStudio', {
      configurable: true,
      value: {
        theme: {
          get: vi.fn(async () => ok({ preference: 'dark' as const, resolvedTheme: 'dark' as const })),
          set: setMock,
          onChanged: vi.fn(() => () => undefined),
        },
        app: {
          getInfo: vi.fn(async () => ok({ name: 'PDF Studio', version: '0.1.0', platform: 'win32' })),
        },
      },
    });

    const user = userEvent.setup();
    render(
      <ThemeProvider>
        <ThemeProbe />
      </ThemeProvider>,
    );

    await waitFor(() => {
      expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    });

    await user.click(screen.getByText('Set Light'));
    expect(setMock).toHaveBeenCalledWith('light');

    Object.defineProperty(window, 'pdfStudio', {
      configurable: true,
      value: undefined,
    });
  });
});
