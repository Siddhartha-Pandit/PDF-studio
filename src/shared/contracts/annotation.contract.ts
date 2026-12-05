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

export const ListAnnotationsInputSchema = z.object({
  documentId: z.string().min(1),
  pageNumber: z.number().int().positive().optional(),
});

export const CreateAnnotationInputSchema = z.object({
  documentId: z.string().min(1),
  pageNumber: z.number().int().positive(),
  type: AnnotationTypeSchema,
  color: AnnotationColorSchema,
  quote: z.string(),
  comment: z.string().default(''),
  author: z.string(),
  tag: z.string().optional(),
  rects: z.array(BoundingBoxSchema),
});

export const UpdateAnnotationInputSchema = z.object({
  documentId: z.string().min(1),
  annotationId: z.string().min(1),
  comment: z.string().optional(),
  color: AnnotationColorSchema.optional(),
  tag: z.string().optional(),
});

export const DeleteAnnotationInputSchema = z.object({
  documentId: z.string().min(1),
  annotationId: z.string().min(1),
});

export const ExportAnnotationsInputSchema = z.object({
  documentId: z.string().min(1),
  format: z.enum(['markdown', 'json', 'csv']),
});

export type CreateAnnotationInput = z.infer<typeof CreateAnnotationInputSchema>;
export type UpdateAnnotationInput = z.infer<typeof UpdateAnnotationInputSchema>;
export type ExportAnnotationsInput = z.infer<typeof ExportAnnotationsInputSchema>;
