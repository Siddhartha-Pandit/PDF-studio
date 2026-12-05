const EN_MESSAGES: Record<string, string> = {
  'app.name': 'PDF Studio',
  'app.tagline': 'Desktop PDF Reader & Editor Foundation',
  'app.mode.read': 'Read Mode',
  'app.mode.edit': 'Edit Mode',
  'app.mode.toggleToEdit': 'Edit',
  'app.mode.toggleToRead': 'Done Editing',
  'app.theme.label': 'Theme',
  'app.theme.light': 'Light',
  'app.theme.dark': 'Dark',
  'app.theme.system': 'System',
  'common.cancel': 'Cancel',
  'common.confirm': 'Confirm',
  'common.close': 'Close',
  'common.clear': 'Clear',
  'common.search': 'Search',
  'common.retry': 'Retry',
  'common.browseFiles': 'Browse files',
  'common.dropFilesHere': 'Drop PDF files here or click to browse',
  'common.loading': 'Loading...',
  'common.noResults': 'No results found',
  'annotation.color.yellow': 'Yellow',
  'annotation.color.green': 'Green',
  'annotation.color.blue': 'Blue',
  'annotation.color.pink': 'Pink',
  'annotation.color.orange': 'Orange',
  'bootstrap.status.ready': 'Design system, theme sync, tool registry, and ModeController initialized.',
  'bootstrap.registry.empty': 'Tool registry ready (0 tools registered yet).',
};

export type TranslationParams = Record<string, string | number>;

/**
 * Lightweight i18n lookup helper ready for future locale loading.
 */
export function t(key: string, params?: TranslationParams): string {
  const template = EN_MESSAGES[key] ?? key;
  if (!params) {
    return template;
  }
  return Object.entries(params).reduce((acc, [paramKey, value]) => {
    return acc.replace(new RegExp(`\\{${paramKey}\\}`, 'g'), String(value));
  }, template);
}
