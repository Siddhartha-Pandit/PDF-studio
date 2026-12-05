import { createHash } from 'node:crypto';
import { open, readFile, stat } from 'node:fs/promises';
import { basename, extname, resolve } from 'node:path';
import type { OpenedDocumentDescriptor } from '@shared/contracts';
import { err, ok, type IAppError, type Result } from '@shared/domain';

const FINGERPRINT_SAMPLE_BYTES = 64 * 1024;

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

export class DocumentFileService {
  public async inspectPdf(filePath: string): Promise<Result<OpenedDocumentDescriptor, IAppError>> {
    const normalizedPath = resolve(filePath);
    if (extname(normalizedPath).toLowerCase() !== '.pdf') {
      return err({
        code: 'INVALID_FILE_TYPE',
        message: 'Only .pdf files can be opened.',
      });
    }

    try {
      const fileStat = await stat(normalizedPath);
      if (!fileStat.isFile()) {
        return err({
          code: 'NOT_A_FILE',
          message: 'Target path is not a regular file.',
        });
      }

      const handle = await open(normalizedPath, 'r');
      try {
        const sampleSize = Math.min(FINGERPRINT_SAMPLE_BYTES, fileStat.size);
        const sampleBuf = Buffer.alloc(sampleSize);
        if (sampleSize > 0) {
          await handle.read(sampleBuf, 0, sampleSize, 0);
        }

        const hash = createHash('sha256')
          .update(sampleBuf)
          .update(String(fileStat.size))
          .digest('hex');

        const id = createHash('sha256').update(normalizedPath).digest('hex').slice(0, 16);

        return ok({
          id: `file-${id}`,
          title: basename(normalizedPath),
          filePath: normalizedPath,
          sizeBytes: fileStat.size,
          sha256: hash,
        });
      } finally {
        await handle.close();
      }
    } catch (cause) {
      return err({
        code: 'FILE_READ_FAILED',
        message: `Could not access "${basename(normalizedPath)}".`,
        cause,
      });
    }
  }

  public async readFullBytes(filePath: string): Promise<Result<Uint8Array, IAppError>> {
    const normalizedPath = resolve(filePath);
    try {
      const buf = await readFile(normalizedPath);
      return ok(new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength));
    } catch (cause) {
      return err({
        code: 'FILE_READ_FAILED',
        message: `Failed to read "${basename(normalizedPath)}".`,
        cause,
      });
    }
  }

  public async readRange(
    filePath: string,
    offset: number,
    length: number,
  ): Promise<Result<Uint8Array, IAppError>> {
    const normalizedPath = resolve(filePath);
    try {
      const handle = await open(normalizedPath, 'r');
      try {
        const buffer = Buffer.alloc(length);
        const { bytesRead } = await handle.read(buffer, 0, length, offset);
        return ok(new Uint8Array(buffer.buffer, buffer.byteOffset, bytesRead));
      } finally {
        await handle.close();
      }
    } catch (cause) {
      return err({
        code: 'FILE_RANGE_READ_FAILED',
        message: `Failed to read range from "${basename(normalizedPath)}".`,
        cause,
      });
    }
  }

  public formatSize(bytes: number): string {
    return formatFileSize(bytes);
  }
}
