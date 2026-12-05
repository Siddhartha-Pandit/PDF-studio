import { z } from 'zod';
import { BoundingBoxSchema } from './common.contract';

export const EditTextInputSchema = z.object({
  documentId: z.string().min(1),
  filePath: z.string().min(1),
  pageNumber: z.number().int().positive(),
  blockId: z.string().min(1),
  nextText: z.string(),
  fontFamily: z.string().optional(),
  fontSizePt: z.number().positive().optional(),
  bbox: BoundingBoxSchema,
  coverOriginal: z.boolean().default(true),
});

export const InsertImageInputSchema = z.object({
  documentId: z.string().min(1),
  filePath: z.string().min(1),
  pageNumber: z.number().int().positive(),
  imagePath: z.string().min(1),
  bbox: BoundingBoxSchema,
  opacity: z.number().min(0.05).max(1).default(1),
});

export const AddLinkInputSchema = z.object({
  documentId: z.string().min(1),
  filePath: z.string().min(1),
  pageNumber: z.number().int().positive(),
  bbox: BoundingBoxSchema,
  targetUrl: z.string().min(1).optional(),
  targetPage: z.number().int().positive().optional(),
  label: z.string().optional(),
});

export const SetCropBoxInputSchema = z.object({
  documentId: z.string().min(1),
  filePath: z.string().min(1),
  pageNumber: z.number().int().positive(),
  cropBox: BoundingBoxSchema,
  applyToAllPages: z.boolean().default(false),
});

export const ApplyWatermarkInputSchema = z.object({
  documentId: z.string().min(1),
  filePath: z.string().min(1),
  text: z.string().min(1),
  opacity: z.number().min(0.05).max(1),
  rotationDeg: z.number().min(-180).max(180),
  pageRange: z.string().optional(),
});

export const ApplyHeaderFooterInputSchema = z.object({
  documentId: z.string().min(1),
  filePath: z.string().min(1),
  headerLeft: z.string().optional(),
  headerCenter: z.string().optional(),
  headerRight: z.string().optional(),
  footerLeft: z.string().optional(),
  footerCenter: z.string().optional(),
  footerRight: z.string().optional(),
});

export const ApplyBackgroundInputSchema = z.object({
  documentId: z.string().min(1),
  filePath: z.string().min(1),
  colorHex: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  opacity: z.number().min(0.05).max(1),
  pageRange: z.string().optional(),
});

export const OrganizePagesInputSchema = z.object({
  documentId: z.string().min(1),
  filePath: z.string().min(1),
  operation: z.enum(['reorder', 'rotate', 'delete', 'extract']),
  pageNumbers: z.array(z.number().int().positive()).min(1),
  rotationDegrees: z.union([z.literal(90), z.literal(180), z.literal(270)]).optional(),
  outputPath: z.string().optional(),
});

export const MergeDocumentsInputSchema = z.object({
  sourcePaths: z.array(z.string().min(1)).min(2),
  outputPath: z.string().min(1),
});

export const SplitDocumentInputSchema = z.object({
  filePath: z.string().min(1),
  outputDir: z.string().min(1),
  pagesPerChunk: z.number().int().positive().default(1),
});

export const ExtractPagesInputSchema = z.object({
  documentId: z.string().min(1),
  filePath: z.string().min(1),
  pageNumbers: z.array(z.number().int().positive()).min(1),
  outputPath: z.string().min(1),
});

export type EditTextInput = z.infer<typeof EditTextInputSchema>;
export type InsertImageInput = z.infer<typeof InsertImageInputSchema>;
export type AddLinkInput = z.infer<typeof AddLinkInputSchema>;
export type SetCropBoxInput = z.infer<typeof SetCropBoxInputSchema>;
export type ApplyWatermarkInput = z.infer<typeof ApplyWatermarkInputSchema>;
export type ApplyHeaderFooterInput = z.infer<typeof ApplyHeaderFooterInputSchema>;
export type ApplyBackgroundInput = z.infer<typeof ApplyBackgroundInputSchema>;
export type OrganizePagesInput = z.infer<typeof OrganizePagesInputSchema>;
export type MergeDocumentsInput = z.infer<typeof MergeDocumentsInputSchema>;
export type SplitDocumentInput = z.infer<typeof SplitDocumentInputSchema>;
export type ExtractPagesInput = z.infer<typeof ExtractPagesInputSchema>;
