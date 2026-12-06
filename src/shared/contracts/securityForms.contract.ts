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

export const ListFormFieldsInputSchema = z.object({
  documentId: z.string().min(1),
  filePath: z.string().min(1),
});

export const SetFormFieldInputSchema = z.object({
  documentId: z.string().min(1),
  filePath: z.string().min(1),
  fieldName: z.string().min(1),
  value: z.union([z.string(), z.boolean()]),
});

export const AddFormFieldInputSchema = z.object({
  documentId: z.string().min(1),
  filePath: z.string().min(1),
  name: z.string().min(1),
  type: FormFieldTypeSchema,
  pageNumber: z.number().int().positive(),
  bbox: BoundingBoxSchema,
  required: z.boolean().default(false),
  options: z.array(z.string()).optional(),
});

export const FlattenFormInputSchema = z.object({
  documentId: z.string().min(1),
  filePath: z.string().min(1),
});

export const DeleteFormFieldInputSchema = z.object({
  documentId: z.string().min(1),
  filePath: z.string().min(1),
  fieldName: z.string().min(1),
});

export const InspectSecurityInputSchema = z.object({
  filePath: z.string().min(1),
});

export const ListSignaturesInputSchema = z.object({
  documentId: z.string().min(1),
  filePath: z.string().min(1),
});

export const ApplyVisualSignatureInputSchema = z.object({
  documentId: z.string().min(1),
  filePath: z.string().min(1),
  pageNumber: z.number().int().positive(),
  bbox: BoundingBoxSchema,
  pngDataUrl: z.string().optional(),
  typedText: z.string().optional(),
});

export const SignDocumentInputSchema = z.object({
  documentId: z.string().min(1),
  filePath: z.string().min(1),
  outputPath: z.string().min(1).optional(),
  pfxPath: z.string().min(1).optional(),
  passphrase: z.string().default(''),
  reason: z.string().min(1),
  location: z.string().optional(),
  commonName: z.string().optional(),
  fieldName: z.string().min(1).optional(),
  visualRect: z
    .object({
      pageNumber: z.number().int().positive(),
      bbox: BoundingBoxSchema,
    })
    .optional(),
});

export const EncryptDocumentInputSchema = z.object({
  documentId: z.string().min(1),
  filePath: z.string().min(1).optional(),
  userPassword: z.string().optional(),
  ownerPassword: z.string().min(1),
  algorithm: z.enum(['aes-128', 'aes-256']),
  allowPrinting: z.boolean(),
  allowCopying: z.boolean(),
  allowModifying: z.boolean(),
  outputPath: z.string().min(1),
});

export const DecryptDocumentInputSchema = z.object({
  filePath: z.string().min(1),
  password: z.string(),
  outputPath: z.string().min(1).optional(),
});

export const RedactDocumentInputSchema = z.object({
  documentId: z.string().min(1),
  filePath: z.string().min(1).optional(),
  regions: z.array(
    z.object({
      id: z.string().min(1),
      pageNumber: z.number().int().positive(),
      bbox: BoundingBoxSchema,
      reason: z.string().optional(),
    }),
  ),
  termsToStrip: z.array(z.string().min(1)).optional(),
  outputPath: z.string().min(1),
});

export const SanitizeDocumentInputSchema = z.object({
  documentId: z.string().min(1),
  filePath: z.string().min(1),
  removeMetadata: z.boolean(),
  removeJavaScript: z.boolean(),
  removeEmbeddedFiles: z.boolean(),
  removeHiddenLayers: z.boolean(),
  outputPath: z.string().min(1),
});

export const BatesNumberingInputSchema = z.object({
  documentId: z.string().min(1),
  filePath: z.string().min(1),
  prefix: z.string().default('DOC-'),
  startNumber: z.number().int().nonnegative().default(1),
  digits: z.number().int().min(3).max(10).default(6),
  position: z.enum(['top-left', 'top-right', 'bottom-left', 'bottom-right']).default('bottom-right'),
  pageRange: z.string().optional(),
  outputPath: z.string().min(1),
});

export type ListFormFieldsInput = z.infer<typeof ListFormFieldsInputSchema>;
export type SetFormFieldInput = z.infer<typeof SetFormFieldInputSchema>;
export type AddFormFieldInput = z.infer<typeof AddFormFieldInputSchema>;
export type DeleteFormFieldInput = z.infer<typeof DeleteFormFieldInputSchema>;
export type FlattenFormInput = z.infer<typeof FlattenFormInputSchema>;
export type InspectSecurityInput = z.infer<typeof InspectSecurityInputSchema>;
export type ListSignaturesInput = z.infer<typeof ListSignaturesInputSchema>;
export type ApplyVisualSignatureInput = z.infer<typeof ApplyVisualSignatureInputSchema>;
export type SignDocumentInput = z.infer<typeof SignDocumentInputSchema>;
export type EncryptDocumentInput = z.infer<typeof EncryptDocumentInputSchema>;
export type DecryptDocumentInput = z.infer<typeof DecryptDocumentInputSchema>;
export type RedactDocumentInput = z.infer<typeof RedactDocumentInputSchema>;
export type SanitizeDocumentInput = z.infer<typeof SanitizeDocumentInputSchema>;
export type BatesNumberingInput = z.infer<typeof BatesNumberingInputSchema>;
