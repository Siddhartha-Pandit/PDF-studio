export const IPC_CHANNELS = {
  // Theme & App
  THEME_GET: 'theme:get',
  THEME_SET: 'theme:set',
  THEME_CHANGED: 'theme:changed',
  APP_GET_INFO: 'app:getInfo',

  // Document & Rendering
  DOCUMENT_OPEN_DIALOG: 'document:openDialog',
  DOCUMENT_OPEN_PATH: 'document:openPath',
  DOCUMENT_READ_BYTES: 'document:readBytes',
  DOCUMENT_READ_RANGE: 'document:readRange',
  DOCUMENT_UPDATE_RECENT: 'document:updateRecent',
  DOCUMENT_CONSUME_PENDING_OPEN: 'document:consumePendingOpen',
  DOCUMENT_OPENED_FROM_OS: 'document:openedFromOs',
  DOCUMENT_SAVE: 'document:save',
  DOCUMENT_SAVE_AS: 'document:saveAs',
  DOCUMENT_CLOSE: 'document:close',
  DOCUMENT_LIST_RECENT: 'document:listRecent',
  DOCUMENT_GET_METRICS: 'document:getMetrics',
  DOCUMENT_RENDER_TILE: 'document:renderTile',
  DOCUMENT_EXTRACT_TEXT: 'document:extractText',

  // Annotations
  ANNOTATION_LIST: 'annotation:list',
  ANNOTATION_CREATE: 'annotation:create',
  ANNOTATION_UPDATE: 'annotation:update',
  ANNOTATION_DELETE: 'annotation:delete',
  ANNOTATION_EXPORT: 'annotation:export',

  // Editing & Page Organization
  EDIT_TEXT: 'editing:editText',
  EDIT_ADD_TEXT: 'editing:addText',
  EDIT_INSERT_IMAGE: 'editing:insertImage',
  EDIT_ADD_LINK: 'editing:addLink',
  EDIT_SET_CROP: 'editing:setCropBox',
  EDIT_WATERMARK: 'editing:applyWatermark',
  EDIT_HEADER_FOOTER: 'editing:applyHeaderFooter',
  EDIT_BACKGROUND: 'editing:applyBackground',
  EDIT_PICK_IMAGE: 'editing:pickImage',
  EDIT_PICK_SAVE_PDF: 'editing:pickSavePdf',
  EDIT_PICK_DIRECTORY: 'editing:pickDirectory',
  ORGANIZE_PAGES: 'editing:organizePages',
  ORGANIZE_MERGE: 'editing:merge',
  ORGANIZE_SPLIT: 'editing:split',
  ORGANIZE_EXTRACT: 'editing:extract',

  // Workers (OCR, Convert, Export, Compress, Web Capture, Progress)
  WORKER_OCR: 'worker:runOcr',
  WORKER_CONVERT: 'worker:convert',
  WORKER_EXPORT: 'worker:export',
  WORKER_COMPRESS: 'worker:compress',
  WORKER_WEB_CAPTURE: 'worker:webCapture',
  WORKER_PICK_CONVERT_SOURCE: 'worker:pickConvertSource',
  WORKER_PICK_EXPORT_PATH: 'worker:pickExportPath',
  WORKER_PROGRESS: 'worker:progress',
  WORKER_CANCEL: 'worker:cancel',

  // Forms & Security
  FORMS_LIST: 'forms:list',
  FORMS_SET_FIELD: 'forms:setField',
  FORMS_ADD_FIELD: 'forms:addField',
  FORMS_FLATTEN: 'forms:flatten',
  SECURITY_LIST_SIGNATURES: 'security:listSignatures',
  SECURITY_VISUAL_SIGN: 'security:applyVisualSignature',
  SECURITY_SIGN: 'security:sign',
  SECURITY_PICK_CERT: 'security:pickCertificate',
  SECURITY_ENCRYPT: 'security:encrypt',
  SECURITY_DECRYPT: 'security:decrypt',
  SECURITY_REDACT: 'security:redact',
  SECURITY_SANITIZE: 'security:sanitize',
  SECURITY_BATES: 'security:bates',

  // Pro, AI, Versions, Plugins, Settings
  COMPARE_RUN: 'compare:run',
  PREFLIGHT_VALIDATE: 'preflight:validate',
  PREFLIGHT_AUTOFIX: 'preflight:autoFix',
  AUTOMATION_RUN: 'automation:runAction',
  AI_INDEX_DOCUMENT: 'ai:indexDocument',
  AI_ASK: 'ai:ask',
  LIBRARY_LIST_VERSIONS: 'library:listVersions',
  LIBRARY_RESTORE_VERSION: 'library:restoreVersion',
  PLUGINS_LIST: 'plugins:list',
  PLUGINS_TOGGLE: 'plugins:toggle',
  SETTINGS_GET: 'settings:get',
  SETTINGS_UPDATE: 'settings:update',
} as const;

export type IpcChannel = (typeof IPC_CHANNELS)[keyof typeof IPC_CHANNELS];
