import type { ISignatureRecord } from './annotation';
import type { IBoundingBox } from './rendering';
import type { IAppError, Result } from './result';

export interface ISigningCertificate {
  readonly pfxPath: string;
  readonly passphrase: string;
  readonly reason: string;
  readonly location?: string;
}

export interface ISigner {
  listSignatures(documentId: string): Promise<Result<readonly ISignatureRecord[], IAppError>>;
  signDocument(
    documentId: string,
    certificate: ISigningCertificate,
    visualRect?: { readonly pageNumber: number; readonly bbox: IBoundingBox },
  ): Promise<Result<ISignatureRecord, IAppError>>;
}

export interface IEncryptionPermissions {
  readonly allowPrinting: boolean;
  readonly allowCopying: boolean;
  readonly allowModifying: boolean;
}

export interface IEncryptionOptions {
  readonly userPassword?: string;
  readonly ownerPassword: string;
  readonly algorithm: 'aes-128' | 'aes-256';
  readonly permissions: IEncryptionPermissions;
}

export interface IEncryptor {
  encryptDocument(
    documentId: string,
    options: IEncryptionOptions,
    outputPath: string,
  ): Promise<Result<string, IAppError>>;
  decryptDocument(filePath: string, password: string): Promise<Result<boolean, IAppError>>;
}

export interface IRedactionRegion {
  readonly id: string;
  readonly pageNumber: number;
  readonly bbox: IBoundingBox;
  readonly reason?: string;
}

export interface IRedactor {
  applyRedactions(
    documentId: string,
    regions: readonly IRedactionRegion[],
    outputPath: string,
  ): Promise<Result<string, IAppError>>;
}

export interface ISanitizeOptions {
  readonly removeMetadata: boolean;
  readonly removeJavaScript: boolean;
  readonly removeEmbeddedFiles: boolean;
  readonly removeHiddenLayers: boolean;
}

export interface ISanitizer {
  sanitizeDocument(
    documentId: string,
    options: ISanitizeOptions,
    outputPath: string,
  ): Promise<Result<string, IAppError>>;
}
