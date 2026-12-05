import { z } from 'zod';

const Uint8ArraySchema = z.custom<Uint8Array>(
  (val) => val instanceof Uint8Array,
  'Expected Uint8Array',
);

export const OcrPageImageSchema = z.object({
  pageNumber: z.number().int().positive(),
  pngBytes: Uint8ArraySchema,
  widthPt: z.number().positive(),
  heightPt: z.number().positive(),
});

export const RunOcrInputSchema = z.object({
  jobId: z.string().min(1),
  documentId: z.string().min(1),
  filePath: z.string().min(1).optional(),
  outputPath: z.string().min(1).optional(),
  languages: z.array(z.string().min(2)).min(1),
  dpi: z.number().int().min(72).max(600).default(300),
  embedTextLayer: z.boolean().default(true),
  pageImages: z.array(OcrPageImageSchema).optional(),
});

export const ConvertToPdfInputSchema = z.object({
  jobId: z.string().min(1),
  source: z.string().min(1),
  format: z.enum(['docx', 'xlsx', 'pptx', 'html', 'url', 'png', 'jpeg', 'markdown', 'txt']),
  outputPath: z.string().min(1),
});

export const ExportPageTextSchema = z.object({
  pageNumber: z.number().int().positive(),
  text: z.string(),
  pngBytes: Uint8ArraySchema.optional(),
});

export const ExportPdfInputSchema = z.object({
  jobId: z.string().min(1),
  documentId: z.string().min(1),
  filePath: z.string().min(1),
  format: z.enum(['docx', 'xlsx', 'pptx', 'html', 'png', 'jpeg', 'txt', 'markdown']),
  outputPath: z.string().min(1),
  pageRange: z.string().optional(),
  dpi: z.number().int().min(72).max(600).optional(),
  pages: z.array(ExportPageTextSchema).optional(),
});

export const CompressPdfInputSchema = z.object({
  jobId: z.string().min(1),
  documentId: z.string().min(1),
  filePath: z.string().min(1),
  outputPath: z.string().min(1),
  preset: z.enum(['screen', 'balanced', 'print']).default('balanced'),
  stripMetadata: z.boolean().default(true),
});

export const WebCaptureInputSchema = z.object({
  jobId: z.string().min(1),
  url: z.string().min(1),
  outputPath: z.string().min(1),
  includeBackground: z.boolean().default(true),
  landscape: z.boolean().default(false),
});

export const CancelJobInputSchema = z.object({
  jobId: z.string().min(1),
});

export const CompressResultSchema = z.object({
  outputPath: z.string(),
  originalBytes: z.number().int().nonnegative(),
  compressedBytes: z.number().int().nonnegative(),
});

export const OcrSummarySchema = z.object({
  pagesProcessed: z.number().int().nonnegative(),
  extractedText: z.string(),
  outputPath: z.string().optional(),
});

export type OcrPageImagePayload = z.infer<typeof OcrPageImageSchema>;
export type RunOcrInput = z.infer<typeof RunOcrInputSchema>;
export type ConvertToPdfInput = z.infer<typeof ConvertToPdfInputSchema>;
export type ExportPageTextPayload = z.infer<typeof ExportPageTextSchema>;
export type ExportPdfInput = z.infer<typeof ExportPdfInputSchema>;
export type CompressPdfInput = z.infer<typeof CompressPdfInputSchema>;
export type WebCaptureInput = z.infer<typeof WebCaptureInputSchema>;
export type CompressResultPayload = z.infer<typeof CompressResultSchema>;
export type OcrSummaryPayload = z.infer<typeof OcrSummarySchema>;
