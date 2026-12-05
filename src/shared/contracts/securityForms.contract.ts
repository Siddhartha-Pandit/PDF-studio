import { z } from 'zod';
import { BoundingBoxSchema } from './common.contract';

export const FormFieldTypeSchema = z.enum([
  'text',
  'checkbox',
  'radio',
  'dropdown',
  'signature',
  'date',
]);

export const SetFormFieldInputSchema = z.object({
  documentId: z.string().min(1),
  fieldName: z.string().min(1),
  value: z.union([z.string(), z.boolean()]),
});

export const AddFormFieldInputSchema = z.object({
  documentId: z.string().min(1),
  name: z.string().min(1),
  type: FormFieldTypeSchema,
  pageNumber: z.number().int().positive(),
  bbox: BoundingBoxSchema,
  required: z.boolean().default(false),
});

export const SignDocumentInputSchema = z.object({
  documentId: z.string().min(1),
  pfxPath: z.string().min(1),
  passphrase: z.string(),
  reason: z.string().min(1),
  location: z.string().optional(),
});

export const EncryptDocumentInputSchema = z.object({
  documentId: z.string().min(1),
  userPassword: z.string().optional(),
  ownerPassword: z.string().min(1),
  algorithm: z.enum(['aes-128', 'aes-256']),
  allowPrinting: z.boolean(),
  allowCopying: z.boolean(),
  allowModifying: z.boolean(),
  outputPath: z.string().min(1),
});

export const RedactDocumentInputSchema = z.object({
  documentId: z.string().min(1),
  regions: z.array(
    z.object({
      id: z.string().min(1),
      pageNumber: z.number().int().positive(),
      bbox: BoundingBoxSchema,
      reason: z.string().optional(),
    }),
  ),
  outputPath: z.string().min(1),
});

export const SanitizeDocumentInputSchema = z.object({
  documentId: z.string().min(1),
  removeMetadata: z.boolean(),
  removeJavaScript: z.boolean(),
  removeEmbeddedFiles: z.boolean(),
  removeHiddenLayers: z.boolean(),
  outputPath: z.string().min(1),
});

export type SignDocumentInput = z.infer<typeof SignDocumentInputSchema>;
export type EncryptDocumentInput = z.infer<typeof EncryptDocumentInputSchema>;
export type RedactDocumentInput = z.infer<typeof RedactDocumentInputSchema>;
