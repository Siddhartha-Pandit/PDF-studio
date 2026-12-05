import type { Config } from 'tailwindcss';
import { pdfStudioPreset } from './src/renderer/design-system/tokens/tailwind.preset';

const config: Config = {
  presets: [pdfStudioPreset as Config],
  content: [
    './src/renderer/index.html',
    './src/renderer/**/*.{ts,tsx}',
    './.storybook/**/*.{ts,tsx}',
  ],
};

export default config;
