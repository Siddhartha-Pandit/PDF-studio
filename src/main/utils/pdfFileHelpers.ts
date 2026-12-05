import { mkdir, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { PDFArray, PDFHexString, PDFNumber, PDFString } from 'pdf-lib';

/**
 * Converts a Node Buffer to an independent Uint8Array view compatible with pdf-lib and jsdom tests.
 */
export function toUint8Array(buf: Buffer): Uint8Array {
  return new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
}

/**
 * Atomically writes bytes to targetPath using a temporary file and rename.
 */
export async function atomicWriteBytes(targetPath: string, bytes: Uint8Array): Promise<void> {
  await mkdir(dirname(targetPath), { recursive: true });
  const tempPath = `${targetPath}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(tempPath, bytes);
  await rename(tempPath, targetPath);
}

/**
 * Parses a human page range string such as "1-3, 5" into sorted 1-based page numbers.
 */
export function parsePageRange(rangeText: string | undefined, pageCount: number): number[] {
  if (!rangeText || rangeText.trim().length === 0) {
    return Array.from({ length: pageCount }, (_, i) => i + 1);
  }
  const indices = new Set<number>();
  for (const part of rangeText.split(',')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    if (trimmed.includes('-')) {
      const dashParts = trimmed.split('-').map((n) => Number.parseInt(n.trim(), 10));
      const start = Math.max(1, Math.min(dashParts[0] ?? 1, dashParts[1] ?? pageCount));
      const end = Math.min(pageCount, Math.max(dashParts[0] ?? 1, dashParts[1] ?? 1));
      for (let p = start; p <= end; p += 1) indices.add(p);
    } else {
      const single = Number.parseInt(trimmed, 10);
      if (!Number.isNaN(single) && single >= 1 && single <= pageCount) {
        indices.add(single);
      }
    }
  }
  return indices.size > 0
    ? Array.from(indices).sort((a, b) => a - b)
    : Array.from({ length: pageCount }, (_, i) => i + 1);
}

/**
 * Safely decodes a PDFString or PDFHexString into UTF-8 text.
 */
export function decodePdfString(val: unknown): string {
  if (val instanceof PDFString || val instanceof PDFHexString) {
    return val.decodeText();
  }
  return '';
}

/**
 * Extracts a numeric tuple from a PDFArray.
 */
export function readNumberArray(arr: unknown): number[] {
  if (!(arr instanceof PDFArray)) return [];
  const out: number[] = [];
  for (let i = 0; i < arr.size(); i += 1) {
    const item = arr.get(i);
    if (item instanceof PDFNumber) {
      out.push(item.asNumber());
    }
  }
  return out;
}
