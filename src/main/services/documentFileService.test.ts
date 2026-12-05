import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { FileDocumentRepository } from '@main/db/documentRepository';
import { DocumentFileService } from './documentFileService';

describe('DocumentFileService & FileDocumentRepository', () => {
  let tempDir: string | null = null;

  afterEach(async () => {
    if (tempDir) {
      await rm(tempDir, { recursive: true, force: true });
      tempDir = null;
    }
  });

  it('rejects non-PDF files and inspects/reads byte ranges for PDFs', async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'pdf-studio-test-'));
    const service = new DocumentFileService();

    const txtPath = join(tempDir, 'notes.txt');
    await writeFile(txtPath, 'hello', 'utf-8');
    const invalid = await service.inspectPdf(txtPath);
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) {
      expect(invalid.error.code).toBe('INVALID_FILE_TYPE');
    }

    const pdfPath = join(tempDir, 'sample.pdf');
    await writeFile(pdfPath, '%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF', 'utf-8');

    const inspected = await service.inspectPdf(pdfPath);
    expect(inspected.ok).toBe(true);
    if (inspected.ok) {
      expect(inspected.value.title).toBe('sample.pdf');
      expect(inspected.value.sizeBytes).toBeGreaterThan(10);
    }

    const range = await service.readRange(pdfPath, 0, 8);
    expect(range.ok).toBe(true);
    if (range.ok) {
      expect(new TextDecoder().decode(range.value)).toBe('%PDF-1.7');
    }
  });

  it('persists and sorts recent documents atomically', async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'pdf-studio-repo-'));
    const repo = new FileDocumentRepository(tempDir);

    await repo.upsertDocument({
      id: 'doc-1',
      title: 'First.pdf',
      filePath: 'C:/First.pdf',
      pageCount: 5,
      currentPage: 2,
      updatedAt: '2026-12-01T10:00:00Z',
      lastOpenedAt: '2026-12-01T10:00:00Z',
      tags: ['PDF'],
      sizeLabel: '120 KB',
      sha256: 'abc',
    });

    await repo.upsertDocument({
      id: 'doc-2',
      title: 'Second.pdf',
      filePath: 'C:/Second.pdf',
      pageCount: 10,
      currentPage: 4,
      updatedAt: '2026-12-02T10:00:00Z',
      lastOpenedAt: '2026-12-02T10:00:00Z',
      tags: ['PDF'],
      sizeLabel: '240 KB',
      sha256: 'def',
    });

    const recent = await repo.listRecent(10);
    expect(recent.ok).toBe(true);
    if (recent.ok) {
      expect(recent.value.map((d) => d.id)).toEqual(['doc-2', 'doc-1']);
    }
  });
});
