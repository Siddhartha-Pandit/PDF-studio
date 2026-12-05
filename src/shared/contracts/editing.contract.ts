import { z } from 'zod';
import { BoundingBoxSchema } from './common.contract';

export const EditTextInputSchema = z.object({
  documentId: z.string().min(1),
  pageNumber: z.number().int().positive(),
  blockId: z.string().min(1),
  nextText: z.string(),
  fontFamily: z.string().optional(),
  fontSizePt: z.number().positive().optional(),
  bbox: BoundingBoxSchema,
});

export const InsertImageInputSchema = z.object({
  documentId: z.string().min(1),
  pageNumber: z.number().int().positive(),
  imagePath: z.string().min(1),
  bbox: BoundingBoxSchema,
});

export const SetCropBoxInputSchema = z.object({
  documentId: z.string().min(1),
  pageNumber: z.number().int().positive(),
  cropBox: BoundingBoxSchema,
});

export const ApplyWatermarkInputSchema = z.object({
  documentId: z.string().min(1),
  text: z.string().min(1),
  opacity: z.number().min(0.05).max(1),
  rotationDeg: z.number().min(-180).max(180),
  pageRange: z.string().optional(),
});

export const ApplyHeaderFooterInputSchema = z.object({
  documentId: z.string().min(1),
  headerLeft: z.string().optional(),
  headerCenter: z.string().optional(),
  headerRight: z.string().optional(),
  footerLeft: z.string().optional(),
  footerCenter: z.string().optional(),
  footerRight: z.string().optional(),
});

export const OrganizePagesInputSchema = z.object({
  documentId: z.string().min(1),
  operation: z.enum(['reorder', 'rotate', 'delete', 'extract']),
  pageNumbers: z.array(z.number().int().positive()),
  rotationDegrees: z.union([z.literal(90), z.literal(180), z.literal(270)]).optional(),
  outputPath: z.string().optional(),
});

export const MergeDocumentsInputSchema = z.object({
  sourcePaths: z.array(z.string().min(1)).min(2),
  outputPath: z.string().min(1),
});

export type EditTextInput = z.infer<typeof EditTextInputSchema>;
export type OrganizePagesInput = z.infer<typeof OrganizePagesInputSchema>;
export type MergeDocumentsInput = z.infer<typeof MergeDocumentsInputSchema>;
