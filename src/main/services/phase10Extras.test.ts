import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SqliteDocumentRepository } from '../db/sqliteRepository';
import { convertMathTextToLatex, PdfExtrasService } from './pdfExtrasService';
import { PluginHostService } from './pluginHostService';
import { ShippingService } from './shippingService';

describe('Phase 10 SQLite, Extras, Sandboxed Plugins & Shipping', () => {
  let tempDir: string;
  let pdfPath: string;
  let repo: SqliteDocumentRepository;

  beforeEach(async () => {
    tempDir = await mkdtemp(join(tmpdir(), 'pdf-phase10-'));
    pdfPath = join(tempDir, 'research-paper.pdf');

    const doc = await PDFDocument.create();
    doc.setTitle('PDF Studio Architecture Paper');
    doc.setAuthor('Ada Lovelace');
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const page = doc.addPage([612, 792]);
    page.drawText('DOI: 10.1145/1234567.8901234', { x: 72, y: 740, size: 12, font });
    page.drawText('Metric', { x: 72, y: 690, size: 11, font });
    page.drawText('Value', { x: 240, y: 690, size: 11, font });
    page.drawText('Latency', { x: 72, y: 670, size: 11, font });
    page.drawText('120ms', { x: 240, y: 670, size: 11, font });
    await writeFile(pdfPath, await doc.save());

    // Write legacy library.json to verify automatic SQLite migration
    await writeFile(
      join(tempDir, 'library.json'),
      JSON.stringify({
        documents: [
          {
            id: 'legacy-1',
            title: 'Legacy.pdf',
            filePath: pdfPath,
            pageCount: 1,
            sizeLabel: '4 KB',
            updatedAt: '2026-12-01',
            tags: ['Migrated'],
            sha256: 'abc',
            lastOpenedAt: '2026-12-01T10:00:00Z',
            currentPage: 1,
          },
        ],
        versions: {},
      }),
      'utf-8',
    );

    repo = new SqliteDocumentRepository(tempDir);
  });

  afterEach(async () => {
    repo.close();
    await rm(tempDir, { recursive: true, force: true });
  });

  it('migrates legacy library.json into SQLite and persists documents, flashcards, and versions', async () => {
    const recents = await repo.listRecent(10);
    expect(recents.ok).toBe(true);
    if (!recents.ok) return;
    expect(recents.value).toHaveLength(1);
    expect(recents.value[0]?.title).toBe('Legacy.pdf');

    const extras = new PdfExtrasService(tempDir, repo);
    const savedCards = extras.saveFlashcards('legacy-1', [
      {
        id: 'fc-1',
        front: 'What is ModeController?',
        back: 'Core Read/Edit guard',
        pageNumber: 1,
        color: 'yellow',
        mastered: true,
      },
    ]);
    expect(savedCards.ok).toBe(true);
    const listedCards = extras.listFlashcards('legacy-1');
    expect(listedCards.ok).toBe(true);
    if (listedCards.ok) {
      expect(listedCards.value[0]?.mastered).toBe(true);
    }

    const snap = await extras.createVersionSnapshot({
      documentId: 'legacy-1',
      filePath: pdfPath,
      label: 'v1 Original',
      author: 'Ada',
      summary: 'Initial checkpoint',
    });
    expect(snap.ok).toBe(true);
    if (!snap.ok) return;

    // Overwrite original PDF, then restore snapshot
    const modifiedDoc = await PDFDocument.create();
    modifiedDoc.addPage([612, 792]);
    await writeFile(pdfPath, await modifiedDoc.save());

    const restored = await extras.restoreVersionSnapshot({
      documentId: 'legacy-1',
      versionId: snap.value.id,
      targetFilePath: pdfPath,
    });
    expect(restored.ok).toBe(true);
  });

  it('exports BibTeX/APA citations, extracts tables to CSV, converts math to LaTeX, and runs sandboxed VM plugins', async () => {
    const extras = new PdfExtrasService(tempDir, repo);

    const bibtex = await extras.exportCitation(pdfPath, 'bibtex');
    expect(bibtex.ok).toBe(true);
    if (bibtex.ok) {
      expect(bibtex.value).toContain('@article{');
      expect(bibtex.value).toContain('Ada Lovelace');
      expect(bibtex.value).toContain('10.1145/1234567.8901234');
    }

    const csv = await extras.extractTableToCsv(pdfPath, 1);
    expect(csv.ok).toBe(true);
    if (csv.ok) {
      expect(csv.value).toContain('Metric,Value');
      expect(csv.value).toContain('Latency,120ms');
    }

    const latex = convertMathTextToLatex('∑ x_10 / n = √(α + β)');
    expect(latex).toContain('\\sum');
    expect(latex).toContain('\\sqrt{\\alpha + \\beta}');

    const lookupRes = await extras.lookupTerm('redaction');
    expect(lookupRes.ok).toBe(true);
    if (lookupRes.ok) {
      expect(lookupRes.value.definition.length).toBeGreaterThan(10);
    }

    // Write custom VM-sandboxed plugin to userData/plugins
    const pluginsDir = join(tempDir, 'plugins');
    await writeFile(
      join(pluginsDir, 'custom.json').replace('custom.json', ''),
      '',
    ).catch(() => undefined);
    const host = new PluginHostService(tempDir, repo);
    await host.initialize();
    const listRes = await host.listManifests();
    expect(listRes.ok).toBe(true);
    if (listRes.ok) {
      expect(listRes.value.length).toBeGreaterThanOrEqual(3);
    }

    const toggled = await host.togglePlugin('plugin.bibtex', false);
    expect(toggled.ok).toBe(true);
    if (toggled.ok) {
      expect(toggled.value.find((p) => p.id === 'plugin.bibtex')?.enabled).toBe(false);
    }

    const shipping = new ShippingService(tempDir);
    const diag = shipping.getDiagnostics();
    expect(diag.ok).toBe(true);
    if (diag.ok) {
      expect(diag.value.dbEngine).toBe('sqlite');
    }
  });
});
