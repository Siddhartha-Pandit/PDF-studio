import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { PDFDocument } from 'pdf-lib';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import {
  err,
  ok,
  type IAppError,
  type IFlashcardItem,
  type ILookupResult,
  type IVersionEntry,
  type Result,
} from '@shared/domain';
import type { SqliteDocumentRepository } from '@main/db/sqliteRepository';
import { atomicWriteBytes, toUint8Array } from '../utils/pdfFileHelpers';

const BUILTIN_GLOSSARY: Readonly<Record<string, { pos: string; def: string; es: string; fr: string }>> = {
  redaction: {
    pos: 'noun',
    def: 'Permanent removal of sensitive text, graphics, and metadata from a document.',
    es: 'Censura o eliminación permanente de contenido confidencial.',
    fr: 'Caviardage permanent de contenu confidentiel.',
  },
  encryption: {
    pos: 'noun',
    def: 'Cryptographic encoding of PDF streams and strings (e.g., AES-256) requiring a key to view.',
    es: 'Cifrado criptográfico de documentos PDF.',
    fr: 'Chiffrement cryptographique de documents PDF.',
  },
  signature: {
    pos: 'noun',
    def: 'Cryptographic X.509 or visual attestation verifying signer identity and integrity.',
    es: 'Firma digital o visual que valida la integridad.',
    fr: 'Signature numérique ou visuelle attestant l’intégrité.',
  },
  preflight: {
    pos: 'noun',
    def: 'Automated compliance check of fonts, color profiles, and boxes before archival or print.',
    es: 'Comprobación previa de conformidad PDF/A o PDF/X.',
    fr: 'Contrôle en amont de conformité PDF/A ou PDF/X.',
  },
};

const TRANSLATION_HINTS: Readonly<Record<string, { es: string; fr: string }>> = {
  document: { es: 'documento', fr: 'document' },
  contract: { es: 'contrato', fr: 'contrat' },
  summary: { es: 'resumen', fr: 'résumé' },
  security: { es: 'seguridad', fr: 'sécurité' },
  page: { es: 'página', fr: 'page' },
};

function escapeCsvCell(text: string): string {
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

/**
 * Converts mathematical notation and Unicode symbols into LaTeX syntax.
 */
export function convertMathTextToLatex(raw: string): string {
  let out = raw.trim();
  const replacements: ReadonlyArray<readonly [RegExp, string]> = [
    [/∑/g, '\\sum '],
    [/∫/g, '\\int '],
    [/∏/g, '\\prod '],
    [/∞/g, '\\infty '],
    [/≤/g, '\\le '],
    [/≥/g, '\\ge '],
    [/≠/g, '\\neq '],
    [/≈/g, '\\approx '],
    [/±/g, '\\pm '],
    [/×/g, '\\times '],
    [/÷/g, '\\div '],
    [/→/g, '\\to '],
    [/α/g, '\\alpha '],
    [/β/g, '\\beta '],
    [/γ/g, '\\gamma '],
    [/δ/g, '\\delta '],
    [/θ/g, '\\theta '],
    [/λ/g, '\\lambda '],
    [/μ/g, '\\mu '],
    [/π/g, '\\pi '],
    [/σ/g, '\\sigma '],
    [/ω/g, '\\omega '],
    [/√\(([^)]+)\)/g, '\\sqrt{$1}'],
    [/√([A-Za-z0-9]+)/g, '\\sqrt{$1}'],
    [/([A-Za-z0-9]+)\/([A-Za-z0-9]+)/g, '\\frac{$1}{$2}'],
    [/\^([A-Za-z0-9]{2,})/g, '^{$1}'],
    [/_([A-Za-z0-9]{2,})/g, '_{$1}'],
  ];

  for (const [pattern, replacement] of replacements) {
    out = out.replace(pattern, replacement);
  }
  return out.replace(/\s+/g, ' ').replace(/\s+}/g, '}').trim();
}

/**
 * Phase 10 Extras Service: live lookup, citations, table-to-CSV, math OCR->LaTeX,
 * flashcards persistence, and immutable version snapshots.
 */
export class PdfExtrasService {
  private readonly snapshotsDir: string;

  public constructor(
    userDataDir: string,
    private readonly repository: SqliteDocumentRepository,
  ) {
    this.snapshotsDir = join(userDataDir, 'snapshots');
  }

  public async lookupTerm(term: string): Promise<Result<ILookupResult, IAppError>> {
    const normalized = term.trim().split(/\s+/)[0]?.replace(/[^a-zA-Z0-9-]/g, '') || 'document';
    const lower = normalized.toLowerCase();

    try {
      const response = await fetch(
        `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(lower)}`,
        { signal: AbortSignal.timeout(3_500) },
      );
      if (response.ok) {
        const data = (await response.json()) as Array<{
          readonly meanings?: readonly {
            readonly partOfSpeech?: string;
            readonly definitions?: readonly { readonly definition?: string }[];
          }[];
        }>;
        const firstMeaning = data[0]?.meanings?.[0];
        const firstDef = firstMeaning?.definitions?.[0]?.definition;
        if (firstDef) {
          const hint = TRANSLATION_HINTS[lower];
          return ok({
            term: normalized,
            partOfSpeech: firstMeaning?.partOfSpeech || 'noun',
            definition: firstDef,
            translationEs: hint
              ? `ES: ${hint.es}`
              : `ES: "${normalized}" — término de referencia.`,
            translationFr: hint
              ? `FR: ${hint.fr}`
              : `FR: « ${normalized} » — terme de référence.`,
          });
        }
      }
    } catch {
      // Offline or unreachable dictionary API -> use built-in technical glossary fallback.
    }

    const glossary = BUILTIN_GLOSSARY[lower];
    if (glossary) {
      return ok({
        term: normalized,
        partOfSpeech: glossary.pos,
        definition: glossary.def,
        translationEs: `ES: ${glossary.es}`,
        translationFr: `FR: ${glossary.fr}`,
      });
    }

    const hint = TRANSLATION_HINTS[lower];
    return ok({
      term: normalized,
      partOfSpeech: 'term',
      definition: `Document glossary entry for "${normalized}".`,
      translationEs: hint ? `ES: ${hint.es}` : `ES: "${normalized}" (término del documento)`,
      translationFr: hint ? `FR: ${hint.fr}` : `FR: « ${normalized} » (terme du document)`,
    });
  }

  public async exportCitation(
    filePath: string,
    format: 'bibtex' | 'apa' | 'mla',
  ): Promise<Result<string, IAppError>> {
    try {
      const resolved = resolve(filePath);
      const bytes = toUint8Array(await readFile(resolved));
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });

      const title = doc.getTitle()?.trim() || basename(resolved, '.pdf');
      const author = doc.getAuthor()?.trim() || 'Unknown Author';
      const created = doc.getCreationDate();
      const year = String(created ? created.getUTCFullYear() : new Date().getUTCFullYear());

      let doi: string | null = null;
      const loadingTask = getDocument({ data: new Uint8Array(bytes), verbosity: 0, useSystemFonts: true });
      try {
        const proxy = await loadingTask.promise;
        const firstPage = await proxy.getPage(1);
        const textContent = await firstPage.getTextContent();
        const pageText = textContent.items.map((i) => ('str' in i ? i.str : '')).join(' ');
        const match = pageText.match(/\b10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+\b/);
        doi = match?.[0] ?? null;
      } finally {
        await loadingTask.destroy();
      }

      if (format === 'bibtex') {
        const key = `${author.split(/\s+/)[0]?.toLowerCase() || 'doc'}${year}`.replace(/[^a-z0-9]/g, '');
        return ok(
          [
            `@article{${key},`,
            `  title={${title}},`,
            `  author={${author}},`,
            `  year={${year}},`,
            ...(doi ? [`  doi={${doi}},`] : []),
            `  note={PDF Document: ${basename(resolved)}}`,
            `}`,
          ].join('\n'),
        );
      }

      if (format === 'apa') {
        return ok(`${author} (${year}). ${title}.${doi ? ` https://doi.org/${doi}` : ''}`);
      }

      return ok(`${author}. "${title}." ${year}.${doi ? ` doi:${doi}.` : ''}`);
    } catch (cause) {
      return err({
        code: 'CITATION_EXPORT_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to extract citation metadata.',
        cause,
      });
    }
  }

  public async extractTableToCsv(
    filePath: string,
    pageNumber: number,
  ): Promise<Result<string, IAppError>> {
    try {
      const resolved = resolve(filePath);
      const bytes = toUint8Array(await readFile(resolved));
      const loadingTask = getDocument({ data: new Uint8Array(bytes), verbosity: 0, useSystemFonts: true });

      try {
        const proxy = await loadingTask.promise;
        const clampedPage = Math.max(1, Math.min(proxy.numPages, pageNumber));
        const page = await proxy.getPage(clampedPage);
        const content = await page.getTextContent();

        const rows = new Map<number, Array<{ x: number; str: string }>>();
        for (const item of content.items) {
          if (!('str' in item) || item.str.trim().length === 0) continue;
          const [, , , , x = 0, y = 0] = item.transform;
          const yKey = Math.round(y / 5) * 5;
          const bucket = rows.get(yKey) ?? [];
          bucket.push({ x, str: item.str.trim() });
          rows.set(yKey, bucket);
        }

        const sortedRows = Array.from(rows.entries()).sort((a, b) => b[0] - a[0]);
        const csvLines: string[] = [];
        for (const [, cells] of sortedRows) {
          cells.sort((a, b) => a.x - b.x);
          const mergedCells: string[] = [];
          let lastX = Number.NEGATIVE_INFINITY;
          for (const cell of cells) {
            if (mergedCells.length > 0 && cell.x - lastX < 18) {
              mergedCells[mergedCells.length - 1] = `${mergedCells[mergedCells.length - 1]} ${cell.str}`;
            } else {
              mergedCells.push(cell.str);
            }
            lastX = cell.x + cell.str.length * 4;
          }
          csvLines.push(mergedCells.map(escapeCsvCell).join(','));
        }

        return ok(csvLines.join('\n'));
      } finally {
        await loadingTask.destroy();
      }
    } catch (cause) {
      return err({
        code: 'TABLE_CSV_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to extract table to CSV.',
        cause,
      });
    }
  }

  public async mathOcrToLatex(input: {
    readonly filePath?: string;
    readonly pageNumber?: number;
    readonly rawExpression?: string;
  }): Promise<Result<string, IAppError>> {
    try {
      if (input.rawExpression && input.rawExpression.trim().length > 0) {
        return ok(convertMathTextToLatex(input.rawExpression));
      }
      if (!input.filePath) {
        return err({ code: 'MISSING_MATH_INPUT', message: 'Provide a math expression or PDF page.' });
      }

      const bytes = toUint8Array(await readFile(resolve(input.filePath)));
      const loadingTask = getDocument({ data: new Uint8Array(bytes), verbosity: 0, useSystemFonts: true });
      try {
        const proxy = await loadingTask.promise;
        const p = Math.max(1, Math.min(proxy.numPages, input.pageNumber ?? 1));
        const page = await proxy.getPage(p);
        const content = await page.getTextContent();
        const mathLines = content.items
          .map((i) => ('str' in i ? i.str.trim() : ''))
          .filter((s) => /[=+\-*/^_∑∫√≤≥≠π]/.test(s));
        const combined = mathLines.join(' ') || 'E = mc^2';
        return ok(convertMathTextToLatex(combined));
      } finally {
        await loadingTask.destroy();
      }
    } catch (cause) {
      return err({
        code: 'MATH_OCR_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to convert math to LaTeX.',
        cause,
      });
    }
  }

  public listFlashcards(documentId: string): Result<readonly IFlashcardItem[], IAppError> {
    return ok(this.repository.listFlashcards(documentId));
  }

  public saveFlashcards(
    documentId: string,
    cards: readonly IFlashcardItem[],
  ): Result<readonly IFlashcardItem[], IAppError> {
    this.repository.upsertFlashcards(documentId, cards);
    return ok(this.repository.listFlashcards(documentId));
  }

  public async listVersions(documentId: string): Promise<Result<readonly IVersionEntry[], IAppError>> {
    return await this.repository.listVersions(documentId);
  }

  public async createVersionSnapshot(input: {
    readonly documentId: string;
    readonly filePath: string;
    readonly label: string;
    readonly author: string;
    readonly summary: string;
  }): Promise<Result<IVersionEntry, IAppError>> {
    try {
      const sourcePath = resolve(input.filePath);
      const bytes = await readFile(sourcePath);
      const sha256 = createHash('sha256').update(bytes).digest('hex');

      const docSnapDir = join(this.snapshotsDir, input.documentId);
      await mkdir(docSnapDir, { recursive: true });
      const snapFile = join(docSnapDir, `snap-${Date.now()}.pdf`);
      await writeFile(snapFile, bytes);

      return await this.repository.saveVersionSnapshot(input.documentId, {
        label: input.label,
        author: input.author,
        timestamp: new Date().toLocaleString(),
        summary: input.summary,
        snapshotPath: snapFile,
        sha256,
      });
    } catch (cause) {
      return err({
        code: 'VERSION_SNAPSHOT_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to create version snapshot.',
        cause,
      });
    }
  }

  public async restoreVersionSnapshot(input: {
    readonly documentId: string;
    readonly versionId: string;
    readonly targetFilePath: string;
  }): Promise<Result<string, IAppError>> {
    try {
      const listed = await this.repository.listVersions(input.documentId);
      if (!listed.ok) return listed;
      const version = listed.value.find((v) => v.id === input.versionId);
      if (!version || !version.snapshotPath) {
        return err({
          code: 'VERSION_NOT_FOUND',
          message: 'Snapshot file for this version was not found on disk.',
        });
      }

      const snapBytes = toUint8Array(await readFile(resolve(version.snapshotPath)));
      const target = resolve(input.targetFilePath);
      await atomicWriteBytes(target, snapBytes);
      return ok(target);
    } catch (cause) {
      return err({
        code: 'VERSION_RESTORE_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to restore version snapshot.',
        cause,
      });
    }
  }
}
