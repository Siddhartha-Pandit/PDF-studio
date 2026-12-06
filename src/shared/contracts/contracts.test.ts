import { describe, expect, it } from 'vitest';
import {
  AiAskInputSchema,
  BatesNumberingInputSchema,
  CreateAnnotationInputSchema,
  DeleteFormFieldInputSchema,
  EncryptDocumentInputSchema,
  IPC_CHANNELS,
  InspectSecurityInputSchema,
  RedactDocumentInputSchema,
  RunOcrInputSchema,
  SanitizeDocumentInputSchema,
  SetThemeInputSchema,
  SignDocumentInputSchema,
  createResultSchema,
} from './index';
import { z } from 'zod';

describe('IPC Contracts', () => {
  it('validates theme, annotation, worker, security, and AI schemas', () => {
    expect(SetThemeInputSchema.parse({ preference: 'dark' })).toEqual({ preference: 'dark' });
    expect(() => SetThemeInputSchema.parse({ preference: 'invalid' })).toThrow();

    const ann = CreateAnnotationInputSchema.parse({
      documentId: 'doc-1',
      pageNumber: 1,
      type: 'highlight',
      color: 'yellow',
      quote: 'hello',
      author: 'Alex',
      rects: [{ x: 10, y: 20, width: 100, height: 14 }],
    });
    expect(ann.comment).toBe('');

    const ocr = RunOcrInputSchema.parse({
      jobId: 'job-1',
      documentId: 'doc-1',
      languages: ['eng'],
    });
    expect(ocr.dpi).toBe(300);

    expect(
      EncryptDocumentInputSchema.safeParse({
        documentId: 'doc-1',
        ownerPassword: 'secret',
        algorithm: 'aes-256',
        allowPrinting: true,
        allowCopying: false,
        allowModifying: false,
        outputPath: 'out.pdf',
      }).success,
    ).toBe(true);

    expect(
      RedactDocumentInputSchema.safeParse({
        documentId: 'doc-1',
        regions: [{ id: 'r1', pageNumber: 1, bbox: { x: 0, y: 0, width: 50, height: 12 } }],
        outputPath: 'redacted.pdf',
      }).success,
    ).toBe(true);

    expect(
      DeleteFormFieldInputSchema.safeParse({
        documentId: 'doc-1',
        filePath: 'sample.pdf',
        fieldName: 'full_name',
      }).success,
    ).toBe(true);

    expect(InspectSecurityInputSchema.safeParse({ filePath: 'sample.pdf' }).success).toBe(true);
    expect(
      SignDocumentInputSchema.safeParse({
        documentId: 'doc-1',
        filePath: 'sample.pdf',
        reason: 'Approval',
        fieldName: 'client_sig',
      }).success,
    ).toBe(true);
    expect(
      SanitizeDocumentInputSchema.safeParse({
        documentId: 'doc-1',
        filePath: 'sample.pdf',
        removeMetadata: true,
        removeJavaScript: true,
        removeEmbeddedFiles: true,
        removeHiddenLayers: true,
        outputPath: 'clean.pdf',
      }).success,
    ).toBe(true);
    expect(
      BatesNumberingInputSchema.parse({
        documentId: 'doc-1',
        filePath: 'sample.pdf',
        outputPath: 'bates.pdf',
      }).digits,
    ).toBe(6);

    expect(
      AiAskInputSchema.parse({
        documentId: 'doc-1',
        prompt: 'Summarize',
        providerId: 'ollama',
        model: 'llama3.2',
      }).topK,
    ).toBe(5);
  });

  it('validates Result discriminated union schemas and unique channel names', () => {
    const schema = createResultSchema(z.object({ count: z.number() }));
    expect(schema.safeParse({ ok: true, value: { count: 3 } }).success).toBe(true);
    expect(
      schema.safeParse({ ok: false, error: { code: 'ERR', message: 'failed' } }).success,
    ).toBe(true);

    const channels = Object.values(IPC_CHANNELS);
    expect(new Set(channels).size).toBe(channels.length);
  });
});
