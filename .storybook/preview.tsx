import type { Preview } from '@storybook/react-vite';
import { useEffect } from 'react';
import '../src/renderer/design-system/tokens/tokens.css';
import { Toast, Tooltip } from '../src/renderer/design-system/primitives';

const preview: Preview = {
  globalTypes: {
    theme: {
      description: 'Global theme for components',
      toolbar: {
        title: 'Theme',
        icon: 'mirror',
        items: [
          { value: 'both', title: 'Light & Dark' },
          { value: 'light', title: 'Light' },
          { value: 'dark', title: 'Dark' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: {
    theme: 'both',
  },
  decorators: [
    (Story, context) => {
      const selectedTheme = (context.globals['theme'] as string | undefined) ?? 'both';
      const singleTheme = selectedTheme === 'dark' ? 'dark' : 'light';

      useEffect(() => {
        document.documentElement.setAttribute('data-theme', singleTheme);
      }, [singleTheme]);

      return (
        <Tooltip.Provider delayDuration={150}>
          <Toast.Provider>
            {selectedTheme === 'both' ? (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <section
                  data-theme="light"
                  className="rounded-panel border border-default bg-app p-5 text-primary"
                >
                  <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">
                    Light
                  </p>
                  <Story />
                </section>
                <section
                  data-theme="dark"
                  className="rounded-panel border border-default bg-app p-5 text-primary"
                >
                  <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted">
                    Dark
                  </p>
                  <Story />
                </section>
              </div>
            ) : (
              <section
                data-theme={singleTheme}
                className="min-h-[160px] rounded-panel border border-default bg-app p-5 text-primary"
              >
                <Story />
              </section>
            )}
            <Toast.Viewport />
          </Toast.Provider>
        </Tooltip.Provider>
      );
    },
  ],
};

export default preview;
