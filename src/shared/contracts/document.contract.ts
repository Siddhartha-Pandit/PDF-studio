import { z } from 'zod';
import { BoundingBoxSchema } from './common.contract';

export const OpenDocumentPathInputSchema = z.object({
  filePath: z.string().min(1),
  password: z.string().optional(),
});

export const SaveDocumentInputSchema = z.object({
  documentId: z.string().min(1),
  incremental: z.boolean().default(false),
});

export const SaveDocumentAsInputSchema = z.object({
  documentId: z.string().min(1),
  outputPath: z.string().min(1),
});

export const CloseDocumentInputSchema = z.object({
  documentId: z.string().min(1),
});

export const RenderTileInputSchema = z.object({
  documentId: z.string().min(1),
  pageNumber: z.number().int().positive(),
  scale: z.number().positive().max(8),
  tileRect: BoundingBoxSchema.optional(),
  priority: z.enum(['visible', 'prefetch', 'thumbnail']).default('visible'),
});

export const ExtractTextInputSchema = z.object({
  documentId: z.string().min(1),
  pageNumber: z.number().int().positive(),
});

export const DocumentMetadataSchema = z.object({
  id: z.string(),
  title: z.string(),
  filePath: z.string(),
  pageCount: z.number().int().nonnegative(),
  hasSignatures: z.boolean(),
  encrypted: z.boolean(),
});

export type OpenDocumentPathInput = z.infer<typeof OpenDocumentPathInputSchema>;
export type SaveDocumentInput = z.infer<typeof SaveDocumentInputSchema>;
export type SaveDocumentAsInput = z.infer<typeof SaveDocumentAsInputSchema>;
export type RenderTileInput = z.infer<typeof RenderTileInputSchema>;
export type ExtractTextInput = z.infer<typeof ExtractTextInputSchema>;
export type DocumentMetadataPayload = z.infer<typeof DocumentMetadataSchema>;
