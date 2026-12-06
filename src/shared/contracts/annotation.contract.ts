import { z } from 'zod';
import { BoundingBoxSchema } from './common.contract';

export const AnnotationTypeSchema = z.enum([
  'highlight',
  'underline',
  'strikethrough',
  'note',
  'ink',
  'shape',
  'stamp',
  'callout',
  'voice',
  'bookmark',
]);

export const AnnotationColorSchema = z.enum(['yellow', 'green', 'blue', 'pink', 'orange']);

export const AnnotationReviewStatusSchema = z.enum(['open', 'resolved']);

export const CommentReplySchema = z.object({
  id: z.string(),
  author: z.string(),
  text: z.string(),
  createdAt: z.string(),
});

export const InkPointSchema = z.object({
  x: z.number(),
  y: z.number(),
});

export const AnnotationGeometrySchema = z.object({
  id: z.string(),
  documentId: z.string(),
  pageNumber: z.number().int().positive(),
  type: AnnotationTypeSchema,
  color: AnnotationColorSchema,
  quote: z.string(),
  comment: z.string(),
  author: z.string(),
  createdAt: z.string(),
  tag: z.string().optional(),
  status: AnnotationReviewStatusSchema.optional(),
  replies: z.array(CommentReplySchema).optional(),
  rects: z.array(BoundingBoxSchema),
  inkPaths: z.array(z.array(InkPointSchema)).optional(),
});

export const ListAnnotationsInputSchema = z.object({
  documentId: z.string().min(1),
  filePath: z.string().min(1).optional(),
  pageNumber: z.number().int().positive().optional(),
});

export const CreateAnnotationInputSchema = z.object({
  documentId: z.string().min(1),
  filePath: z.string().min(1).optional(),
  pageNumber: z.number().int().positive(),
  type: AnnotationTypeSchema,
  color: AnnotationColorSchema,
  quote: z.string(),
  comment: z.string().default(''),
  author: z.string(),
  tag: z.string().optional(),
  status: AnnotationReviewStatusSchema.optional(),
  replies: z.array(CommentReplySchema).optional(),
  rects: z.array(BoundingBoxSchema),
  inkPaths: z.array(z.array(InkPointSchema)).optional(),
});

export const UpdateAnnotationInputSchema = z.object({
  documentId: z.string().min(1),
  annotationId: z.string().min(1),
  comment: z.string().optional(),
  color: AnnotationColorSchema.optional(),
  tag: z.string().optional(),
  status: AnnotationReviewStatusSchema.optional(),
  replies: z.array(CommentReplySchema).optional(),
});

export const DeleteAnnotationInputSchema = z.object({
  documentId: z.string().min(1),
  annotationId: z.string().min(1),
});

export const ExportAnnotationsInputSchema = z.object({
  documentId: z.string().min(1),
  format: z.enum(['markdown', 'json', 'csv']),
  annotations: z.array(AnnotationGeometrySchema).optional(),
});

export const SaveAnnotatedPdfInputSchema = z.object({
  documentId: z.string().min(1),
  filePath: z.string().min(1),
  annotations: z.array(AnnotationGeometrySchema),
  outputPath: z.string().min(1).optional(),
});

export type CreateAnnotationInput = z.infer<typeof CreateAnnotationInputSchema>;
export type UpdateAnnotationInput = z.infer<typeof UpdateAnnotationInputSchema>;
export type ExportAnnotationsInput = z.infer<typeof ExportAnnotationsInputSchema>;
export type SaveAnnotatedPdfInput = z.infer<typeof SaveAnnotatedPdfInputSchema>;
