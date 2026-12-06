import { z } from 'zod';
import { BoundingBoxSchema } from './common.contract';
import { ThemePreferenceSchema } from './theme.contract';

export const CompareDocumentsInputSchema = z.object({
  leftPath: z.string().min(1),
  rightPath: z.string().min(1),
  mode: z.enum(['text', 'pixel', 'both']),
});

export const PreflightInputSchema = z.object({
  documentId: z.string().min(1),
  filePath: z.string().min(1),
  standard: z.enum(['pdfa-2b', 'pdfx-4', 'pdfe-1', 'pdfua-1']),
  outputPath: z.string().min(1).optional(),
});

export const AccessibilityAuditInputSchema = z.object({
  documentId: z.string().min(1),
  filePath: z.string().min(1),
});

export const AccessibilityFixInputSchema = z.object({
  documentId: z.string().min(1),
  filePath: z.string().min(1),
  language: z.string().min(2).default('en-US'),
  title: z.string().optional(),
  figureAltText: z.string().optional(),
  readingOrder: z.array(z.string()).optional(),
  outputPath: z.string().min(1).optional(),
});

export const PrintInspectInputSchema = z.object({
  documentId: z.string().min(1),
  filePath: z.string().min(1),
});

export const PrintExportPressInputSchema = z.object({
  documentId: z.string().min(1),
  filePath: z.string().min(1),
  bleedPt: z.number().min(0).max(72).default(9),
  addCropMarks: z.boolean().default(true),
  enableOverprint: z.boolean().default(false),
  outputPath: z.string().min(1),
});

export const RunAutomationInputSchema = z.object({
  documentId: z.string().min(1),
  filePath: z.string().min(1),
  stepIds: z.array(z.string().min(1)).min(1),
  outputPath: z.string().min(1).optional(),
});

export const AiDocumentRefSchema = z.object({
  documentId: z.string().min(1),
  title: z.string().min(1),
  filePath: z.string().min(1).optional(),
  fallbackText: z.string().optional(),
});

export const AiIndexInputSchema = z.object({
  documentId: z.string().min(1),
  filePath: z.string().min(1).optional(),
  fallbackText: z.string().optional(),
  providerId: z.enum(['ollama', 'openai', 'anthropic', 'gemini']).default('ollama'),
  model: z.string().optional(),
  endpoint: z.string().optional(),
  apiKey: z.string().optional(),
});

export const AiIndexResultSchema = z.object({
  documentId: z.string(),
  chunkCount: z.number().int().nonnegative(),
  pageCount: z.number().int().nonnegative(),
});

export const AiCitationPayloadSchema = z.object({
  pageNumber: z.number().int().positive(),
  excerpt: z.string(),
  documentId: z.string().optional(),
  documentTitle: z.string().optional(),
  bbox: BoundingBoxSchema.optional(),
});

export const AiAskInputSchema = z.object({
  documentId: z.string().min(1),
  documents: z.array(AiDocumentRefSchema).optional(),
  prompt: z.string().min(1),
  task: z.enum(['qa', 'summary', 'outline', 'audio']).default('qa'),
  providerId: z.string().min(1),
  model: z.string().min(1),
  endpoint: z.string().optional(),
  apiKey: z.string().optional(),
  topK: z.number().int().min(1).max(20).default(5),
});

export const AiAskResultSchema = z.object({
  answer: z.string(),
  task: z.enum(['qa', 'summary', 'outline', 'audio']),
  citations: z.array(AiCitationPayloadSchema),
  audioScript: z.string().optional(),
  usedFallback: z.boolean(),
});

export const TogglePluginInputSchema = z.object({
  pluginId: z.string().min(1),
  enabled: z.boolean(),
});

export const LookupTermInputSchema = z.object({
  term: z.string().min(1),
});

export const ExportCitationInputSchema = z.object({
  filePath: z.string().min(1),
  format: z.enum(['bibtex', 'apa', 'mla']).default('bibtex'),
});

export const TableToCsvInputSchema = z.object({
  filePath: z.string().min(1),
  pageNumber: z.number().int().positive().default(1),
});

export const MathOcrInputSchema = z.object({
  filePath: z.string().min(1).optional(),
  pageNumber: z.number().int().positive().optional(),
  rawExpression: z.string().optional(),
});

export const FlashcardItemSchema = z.object({
  id: z.string().min(1),
  front: z.string(),
  back: z.string(),
  pageNumber: z.number().int().positive(),
  color: z.string(),
  mastered: z.boolean(),
});

export const ListFlashcardsInputSchema = z.object({
  documentId: z.string().min(1),
});

export const SaveFlashcardsInputSchema = z.object({
  documentId: z.string().min(1),
  cards: z.array(FlashcardItemSchema),
});

export const ListVersionsInputSchema = z.object({
  documentId: z.string().min(1),
});

export const CreateVersionSnapshotInputSchema = z.object({
  documentId: z.string().min(1),
  filePath: z.string().min(1),
  label: z.string().min(1),
  author: z.string().min(1).default('You'),
  summary: z.string().default('Manual snapshot'),
});

export const RestoreVersionSnapshotInputSchema = z.object({
  documentId: z.string().min(1),
  versionId: z.string().min(1),
  targetFilePath: z.string().min(1),
});

export const CheckUpdatesInputSchema = z.object({
  feedUrl: z.string().optional(),
});

export const UpdateSettingsInputSchema = z.object({
  theme: ThemePreferenceSchema.optional(),
  aiProvider: z.enum(['ollama', 'openai', 'anthropic', 'gemini']).optional(),
  aiModel: z.string().optional(),
});

export type CompareDocumentsInput = z.infer<typeof CompareDocumentsInputSchema>;
export type PreflightInput = z.infer<typeof PreflightInputSchema>;
export type AccessibilityAuditInput = z.infer<typeof AccessibilityAuditInputSchema>;
export type AccessibilityFixInput = z.infer<typeof AccessibilityFixInputSchema>;
export type PrintInspectInput = z.infer<typeof PrintInspectInputSchema>;
export type PrintExportPressInput = z.infer<typeof PrintExportPressInputSchema>;
export type RunAutomationInput = z.infer<typeof RunAutomationInputSchema>;
export type AiDocumentRefInput = z.infer<typeof AiDocumentRefSchema>;
export type AiIndexInput = z.infer<typeof AiIndexInputSchema>;
export type AiIndexResultPayload = z.infer<typeof AiIndexResultSchema>;
export type AiAskInput = z.infer<typeof AiAskInputSchema>;
export type AiAskResultPayload = z.infer<typeof AiAskResultSchema>;
export type LookupTermInput = z.infer<typeof LookupTermInputSchema>;
export type ExportCitationInput = z.infer<typeof ExportCitationInputSchema>;
export type TableToCsvInput = z.infer<typeof TableToCsvInputSchema>;
export type MathOcrInput = z.infer<typeof MathOcrInputSchema>;
export type SaveFlashcardsInput = z.infer<typeof SaveFlashcardsInputSchema>;
export type CreateVersionSnapshotInput = z.infer<typeof CreateVersionSnapshotInputSchema>;
export type RestoreVersionSnapshotInput = z.infer<typeof RestoreVersionSnapshotInputSchema>;
export type UpdateSettingsInput = z.infer<typeof UpdateSettingsInputSchema>;
