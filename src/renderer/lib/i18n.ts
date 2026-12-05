const EN_MESSAGES: Record<string, string> = {
  'app.name': 'PDF Studio',
  'app.tagline': 'Desktop PDF Reader & Editor',
  'app.menu': 'Menu',
  'app.mode.read': 'Read',
  'app.mode.edit': 'Edit',
  'app.mode.editingBadge': 'Editing',
  'app.mode.toggleToEdit': 'Edit',
  'app.mode.toggleToRead': 'Done Editing',
  'app.theme.label': 'Theme',
  'app.theme.light': 'Light',
  'app.theme.dark': 'Dark',
  'app.theme.system': 'System',
  'app.share': 'Share',
  'app.allTools': 'All Tools',
  'app.library': 'Library',
  'app.focusMode': 'Focus Mode',
  'app.exitFocusMode': 'Exit Focus',
  'common.cancel': 'Cancel',
  'common.confirm': 'Confirm',
  'common.save': 'Save',
  'common.saveAs': 'Save As',
  'common.discard': 'Discard',
  'common.close': 'Close',
  'common.clear': 'Clear',
  'common.search': 'Search',
  'common.retry': 'Retry',
  'common.apply': 'Apply',
  'common.export': 'Export',
  'common.browseFiles': 'Browse files',
  'common.dropFilesHere': 'Drop PDF files here or click to browse',
  'common.loading': 'Loading...',
  'common.noResults': 'No results found',
  'annotation.color.yellow': 'Yellow',
  'annotation.color.green': 'Green',
  'annotation.color.blue': 'Blue',
  'annotation.color.pink': 'Pink',
  'annotation.color.orange': 'Orange',
  'unsaved.title': 'Unsaved changes in Edit mode',
  'unsaved.description': 'You have unsaved content edits. Save before returning to Read mode?',
  'error.corrupt.title': 'Unable to open PDF',
  'error.corrupt.message': 'This file appears corrupted or uses an unsupported cross-reference table.',
  'error.password.title': 'Password required',
  'error.password.message': 'Incorrect password. Enter the document open password to decrypt.',
  'empty.document.title': 'No document open',
  'empty.document.description': 'Open a file from the Library, drag a PDF here, or pick a tool from All Tools.',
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
