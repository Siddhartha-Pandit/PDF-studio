import { z } from 'zod';

export const RunOcrInputSchema = z.object({
  jobId: z.string().min(1),
  documentId: z.string().min(1),
  languages: z.array(z.string().min(2)).min(1),
  dpi: z.number().int().min(72).max(600).default(300),
  embedTextLayer: z.boolean().default(true),
});

export const ConvertToPdfInputSchema = z.object({
  jobId: z.string().min(1),
  source: z.string().min(1),
  format: z.enum(['docx', 'xlsx', 'pptx', 'html', 'url', 'png', 'jpeg', 'markdown']),
  outputPath: z.string().min(1),
});

export const ExportPdfInputSchema = z.object({
  jobId: z.string().min(1),
  documentId: z.string().min(1),
  format: z.enum(['docx', 'xlsx', 'pptx', 'html', 'png', 'jpeg', 'txt', 'markdown']),
  outputPath: z.string().min(1),
  pageRange: z.string().optional(),
  dpi: z.number().int().min(72).max(600).optional(),
});

export const CancelJobInputSchema = z.object({
  jobId: z.string().min(1),
});

export type RunOcrInput = z.infer<typeof RunOcrInputSchema>;
export type ConvertToPdfInput = z.infer<typeof ConvertToPdfInputSchema>;
export type ExportPdfInput = z.infer<typeof ExportPdfInputSchema>;
