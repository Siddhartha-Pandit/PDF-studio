import { z } from 'zod';
import { BoundingBoxSchema } from './common.contract';

export const OpenDocumentPathInputSchema = z.object({
  filePath: z.string().min(1),
  password: z.string().optional(),
});

export const ReadFileBytesInputSchema = z.object({
  filePath: z.string().min(1),
});

export const ReadFileRangeInputSchema = z.object({
  filePath: z.string().min(1),
  offset: z.number().int().nonnegative(),
  length: z.number().int().positive().max(16 * 1024 * 1024),
});

export const UpdateRecentDocumentInputSchema = z.object({
  id: z.string().min(1),
  currentPage: z.number().int().positive(),
  pageCount: z.number().int().positive().optional(),
});

export const OpenedDocumentDescriptorSchema = z.object({
  id: z.string(),
  title: z.string(),
  filePath: z.string(),
  sizeBytes: z.number().int().nonnegative(),
  sha256: z.string(),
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
export type ReadFileBytesInput = z.infer<typeof ReadFileBytesInputSchema>;
export type ReadFileRangeInput = z.infer<typeof ReadFileRangeInputSchema>;
export type UpdateRecentDocumentInput = z.infer<typeof UpdateRecentDocumentInputSchema>;
export type OpenedDocumentDescriptor = z.infer<typeof OpenedDocumentDescriptorSchema>;
export type SaveDocumentInput = z.infer<typeof SaveDocumentInputSchema>;
export type SaveDocumentAsInput = z.infer<typeof SaveDocumentAsInputSchema>;
export type RenderTileInput = z.infer<typeof RenderTileInputSchema>;
export type ExtractTextInput = z.infer<typeof ExtractTextInputSchema>;
export type DocumentMetadataPayload = z.infer<typeof DocumentMetadataSchema>;
