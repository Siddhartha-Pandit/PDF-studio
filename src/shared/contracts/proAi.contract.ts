import { z } from 'zod';
import { ThemePreferenceSchema } from './theme.contract';

export const CompareDocumentsInputSchema = z.object({
  leftPath: z.string().min(1),
  rightPath: z.string().min(1),
  mode: z.enum(['text', 'pixel', 'both']),
});

export const PreflightInputSchema = z.object({
  documentId: z.string().min(1),
  standard: z.enum(['pdfa-2b', 'pdfx-4', 'pdfe-1', 'pdfua-1']),
});

export const RunAutomationInputSchema = z.object({
  documentId: z.string().min(1),
  stepIds: z.array(z.string().min(1)).min(1),
});

export const AiIndexInputSchema = z.object({
  documentId: z.string().min(1),
});

export const AiAskInputSchema = z.object({
  documentId: z.string().min(1),
  prompt: z.string().min(1),
  providerId: z.string().min(1),
  model: z.string().min(1),
  topK: z.number().int().min(1).max(20).default(5),
});

export const TogglePluginInputSchema = z.object({
  pluginId: z.string().min(1),
  enabled: z.boolean(),
});

export const UpdateSettingsInputSchema = z.object({
  theme: ThemePreferenceSchema.optional(),
  aiProvider: z.enum(['ollama', 'openai', 'anthropic', 'gemini']).optional(),
  aiModel: z.string().optional(),
});

export type CompareDocumentsInput = z.infer<typeof CompareDocumentsInputSchema>;
export type PreflightInput = z.infer<typeof PreflightInputSchema>;
export type AiAskInput = z.infer<typeof AiAskInputSchema>;
export type UpdateSettingsInput = z.infer<typeof UpdateSettingsInputSchema>;
