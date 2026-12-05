import type { IAppError, Result } from './result';

export type ConvertInputFormat = 'docx' | 'xlsx' | 'pptx' | 'html' | 'url' | 'png' | 'jpeg' | 'markdown';

export type ExportOutputFormat = 'docx' | 'xlsx' | 'pptx' | 'html' | 'png' | 'jpeg' | 'txt' | 'markdown';

export interface IConvertJobOptions {
  readonly source: string;
  readonly format: ConvertInputFormat;
  readonly outputPath: string;
}

export interface IConverter {
  convertToPdf(options: IConvertJobOptions): Promise<Result<string, IAppError>>;
}

export interface IExportOptions {
  readonly documentId: string;
  readonly outputPath: string;
  readonly format: ExportOutputFormat;
  readonly pageRange?: string;
  readonly dpi?: number;
}

export interface IExporter {
  readonly id: string;
  readonly format: ExportOutputFormat;
  readonly label: string;
  exportDocument(options: IExportOptions): Promise<Result<string, IAppError>>;
}
