import type { IBoundingBox } from './rendering';
import type { IAppError, Result } from './result';
import type { FormFieldType } from './workspace';

export interface IAcroFormField {
  readonly id: string;
  readonly name: string;
  readonly type: FormFieldType;
  readonly pageNumber: number;
  readonly bbox: IBoundingBox;
  readonly required: boolean;
  readonly value: string | boolean;
  readonly options?: readonly string[];
}

export interface IFormEngine {
  listFields(documentId: string): Promise<Result<readonly IAcroFormField[], IAppError>>;
  setFieldValue(
    documentId: string,
    fieldName: string,
    value: string | boolean,
  ): Promise<Result<void, IAppError>>;
  addField(
    documentId: string,
    field: Omit<IAcroFormField, 'id'>,
  ): Promise<Result<IAcroFormField, IAppError>>;
  flattenForm(documentId: string): Promise<Result<void, IAppError>>;
}
