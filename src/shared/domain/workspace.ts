export type AppScreenId =
  | 'viewer'
  | 'library'
  | 'all-tools'
  | 'merge'
  | 'organize'
  | 'compare'
  | 'redact'
  | 'forms'
  | 'fill-sign'
  | 'request-signatures'
  | 'protect'
  | 'optimize'
  | 'ocr'
  | 'convert-to-pdf'
  | 'export'
  | 'web-capture'
  | 'portfolio'
  | 'action-wizard'
  | 'accessibility'
  | 'preflight'
  | 'print'
  | 'measure'
  | 'flashcards'
  | 'versions'
  | 'plugins'
  | 'scholar'
  | 'settings';

export type LeftSidebarSection =
  | 'thumbnails'
  | 'outline'
  | 'annotations'
  | 'attachments'
  | 'layers'
  | 'search'
  | 'signatures';

export type RightPanelSection = 'properties' | 'comments' | 'ai';

export interface IRedactionMark {
  readonly id: string;
  readonly pageNumber: number;
  readonly text: string;
  readonly reason: string;
  readonly status: 'marked' | 'reviewed' | 'applied';
}

export type FormFieldType = 'text' | 'checkbox' | 'radio' | 'dropdown' | 'signature' | 'date';

export interface IFormFieldItem {
  readonly id: string;
  readonly name: string;
  readonly type: FormFieldType;
  readonly pageNumber: number;
  readonly required: boolean;
}

export interface IFlashcardItem {
  readonly id: string;
  readonly front: string;
  readonly back: string;
  readonly pageNumber: number;
  readonly color: string;
  readonly mastered: boolean;
}

export interface IVersionEntry {
  readonly id: string;
  readonly label: string;
  readonly author: string;
  readonly timestamp: string;
  readonly summary: string;
  readonly current?: boolean;
  readonly snapshotPath?: string;
  readonly sha256?: string;
}

export interface IPluginManifest {
  readonly id: string;
  readonly name: string;
  readonly version: string;
  readonly description: string;
  readonly permissions: readonly string[];
  readonly enabled: boolean;
}

export interface IActionStepTemplate {
  readonly id: string;
  readonly toolId: string;
  readonly label: string;
  readonly description: string;
  readonly enabled: boolean;
}
