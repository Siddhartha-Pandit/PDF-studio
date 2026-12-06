import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import {
  PDFArray,
  PDFCheckBox,
  PDFDict,
  PDFDocument,
  PDFDropdown,
  PDFField,
  PDFName,
  PDFOptionList,
  PDFRadioGroup,
  PDFRef,
  PDFSignature,
  PDFString,
  PDFTextField,
  type PDFPage,
} from 'pdf-lib';
import type {
  AddFormFieldInput,
  DeleteFormFieldInput,
  FlattenFormInput,
  ListFormFieldsInput,
  SetFormFieldInput,
} from '@shared/contracts';
import {
  err,
  ok,
  type FormFieldType,
  type IAcroFormField,
  type IAppError,
  type Result,
} from '@shared/domain';
import { atomicWriteBytes, toUint8Array } from '../utils/pdfFileHelpers';

/**
 * Real AcroForm reader, filler, builder, and flattener backed by pdf-lib (MIT).
 */
export class PdfFormService {
  /**
   * Reads all AcroForm fields from the PDF on disk.
   */
  public async listFields(
    input: ListFormFieldsInput,
  ): Promise<Result<readonly IAcroFormField[], IAppError>> {
    try {
      const resolved = resolve(input.filePath);
      const bytes = toUint8Array(await readFile(resolved));
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const fields = this.extractFields(doc);
      return ok(fields);
    } catch (cause) {
      return err({
        code: 'FORM_LIST_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to list PDF form fields.',
        cause,
      });
    }
  }

  /**
   * Sets a form field value and persists updated appearances atomically.
   */
  public async setFieldValue(
    input: SetFormFieldInput,
  ): Promise<Result<readonly IAcroFormField[], IAppError>> {
    try {
      const resolved = resolve(input.filePath);
      const bytes = toUint8Array(await readFile(resolved));
      const doc = await PDFDocument.load(bytes);
      const form = doc.getForm();
      const field = form.getFieldMaybe(input.fieldName);
      if (!field) {
        return err({
          code: 'FIELD_NOT_FOUND',
          message: `Form field "${input.fieldName}" was not found.`,
        });
      }

      this.applyFieldValue(field, input.value);
      try {
        form.updateFieldAppearances();
      } catch {
        // Best-effort appearance regeneration; field value itself is persisted in /V.
      }

      await atomicWriteBytes(resolved, await doc.save());
      return ok(this.extractFields(doc));
    } catch (cause) {
      return err({
        code: 'FORM_SET_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to update form field value.',
        cause,
      });
    }
  }

  /**
   * Adds a new interactive AcroForm field to the specified page and persists atomically.
   */
  public async addField(input: AddFormFieldInput): Promise<Result<IAcroFormField, IAppError>> {
    try {
      const resolved = resolve(input.filePath);
      const bytes = toUint8Array(await readFile(resolved));
      const doc = await PDFDocument.load(bytes);
      const page = doc.getPages()[input.pageNumber - 1];
      if (!page) {
        return err({
          code: 'INVALID_PAGE',
          message: `Page ${input.pageNumber} does not exist.`,
        });
      }

      const form = doc.getForm();
      if (form.getFieldMaybe(input.name)) {
        return err({
          code: 'FIELD_EXISTS',
          message: `A form field named "${input.name}" already exists.`,
        });
      }

      const created = this.createFieldOnPage(doc, page, input);
      await atomicWriteBytes(resolved, await doc.save());

      const refreshed = this.extractFields(doc).find((f) => f.name === input.name);
      return ok(
        refreshed ?? {
          id: input.name,
          name: input.name,
          type: input.type,
          pageNumber: input.pageNumber,
          bbox: input.bbox,
          required: input.required,
          value: input.type === 'checkbox' ? false : '',
          ...(created.options ? { options: created.options } : {}),
        },
      );
    } catch (cause) {
      return err({
        code: 'FORM_ADD_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to add form field.',
        cause,
      });
    }
  }

  /**
   * Deletes an AcroForm field and all of its widget annotations atomically.
   */
  public async deleteField(
    input: DeleteFormFieldInput,
  ): Promise<Result<readonly IAcroFormField[], IAppError>> {
    try {
      const resolved = resolve(input.filePath);
      const bytes = toUint8Array(await readFile(resolved));
      const doc = await PDFDocument.load(bytes);
      const form = doc.getForm();
      const field = form.getFieldMaybe(input.fieldName);
      if (!field) {
        return err({
          code: 'FIELD_NOT_FOUND',
          message: `Form field "${input.fieldName}" was not found.`,
        });
      }

      const pages = doc.getPages();
      for (const widget of field.acroField.getWidgets()) {
        const widgetRef = doc.context.getObjectRef(widget.dict);
        if (widgetRef) {
          for (const page of pages) {
            page.node.removeAnnot(widgetRef);
          }
        }
      }
      if (field instanceof PDFSignature) {
        for (const page of pages) {
          page.node.removeAnnot(field.ref);
        }
      }
      form.acroForm.removeField(field.acroField);

      await atomicWriteBytes(resolved, await doc.save());
      return ok(this.extractFields(doc));
    } catch (cause) {
      return err({
        code: 'FORM_DELETE_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to delete form field.',
        cause,
      });
    }
  }

  /**
   * Flattens all interactive AcroForm fields into static page content streams.
   */
  public async flattenForm(input: FlattenFormInput): Promise<Result<string, IAppError>> {
    try {
      const resolved = resolve(input.filePath);
      const bytes = toUint8Array(await readFile(resolved));
      const doc = await PDFDocument.load(bytes);
      const form = doc.getForm();
      const pages = doc.getPages();
      for (const field of [...form.getFields()]) {
        if (field instanceof PDFSignature) {
          for (const page of pages) {
            page.node.removeAnnot(field.ref);
          }
          form.acroForm.removeField(field.acroField);
        }
      }
      try {
        form.updateFieldAppearances();
      } catch {
        // Proceed with flattening existing appearances.
      }
      form.flatten();
      await atomicWriteBytes(resolved, await doc.save());
      return ok(resolved);
    } catch (cause) {
      return err({
        code: 'FORM_FLATTEN_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to flatten PDF form.',
        cause,
      });
    }
  }

  private createFieldOnPage(
    doc: PDFDocument,
    page: PDFPage,
    input: AddFormFieldInput,
  ): { readonly options?: readonly string[] } {
    const form = doc.getForm();
    const { x, y, width, height } = input.bbox;

    switch (input.type) {
      case 'text':
      case 'date': {
        const tf = form.createTextField(input.name);
        if (input.type === 'date') {
          tf.setText('YYYY-MM-DD');
        }
        tf.addToPage(page, { x, y, width, height, borderWidth: 1 });
        if (input.required) tf.enableRequired();
        return {};
      }
      case 'checkbox': {
        const cb = form.createCheckBox(input.name);
        cb.addToPage(page, {
          x,
          y,
          width: Math.max(12, Math.min(width, height)),
          height: Math.max(12, Math.min(width, height)),
          borderWidth: 1,
        });
        if (input.required) cb.enableRequired();
        return {};
      }
      case 'radio': {
        const options =
          input.options && input.options.length > 0 ? input.options : ['Option A', 'Option B'];
        const rg = form.createRadioGroup(input.name);
        const step = Math.max(20, width / options.length);
        const size = Math.max(12, Math.min(18, height));
        for (let i = 0; i < options.length; i += 1) {
          const opt = options[i] ?? `Option ${i + 1}`;
          rg.addOptionToPage(opt, page, {
            x: x + i * step,
            y,
            width: size,
            height: size,
            borderWidth: 1,
          });
        }
        if (input.required) rg.enableRequired();
        return { options };
      }
      case 'dropdown': {
        const options =
          input.options && input.options.length > 0 ? input.options : ['Choice 1', 'Choice 2'];
        const dd = form.createDropdown(input.name);
        dd.addOptions([...options]);
        dd.addToPage(page, { x, y, width, height, borderWidth: 1 });
        if (input.required) dd.enableRequired();
        return { options };
      }
      case 'signature': {
        this.createSignatureField(doc, page, input);
        return {};
      }
    }
  }

  private createSignatureField(doc: PDFDocument, page: PDFPage, input: AddFormFieldInput): void {
    const { context } = doc;
    const { x, y, width, height } = input.bbox;
    const widgetDict = context.obj({
      Type: 'Annot',
      Subtype: 'Widget',
      FT: 'Sig',
      T: PDFString.of(input.name),
      Rect: [x, y, x + width, y + height],
      P: page.ref,
      F: 4,
      Ff: input.required ? 2 : 0,
    });
    const widgetRef = context.register(widgetDict);

    let annots = page.node.Annots();
    if (!annots) {
      annots = context.obj([]) as PDFArray;
      page.node.set(PDFName.of('Annots'), annots);
    }
    annots.push(widgetRef);

    const form = doc.getForm();
    let fields = form.acroForm.dict.lookupMaybe(PDFName.of('Fields'), PDFArray);
    if (!fields) {
      fields = context.obj([]) as PDFArray;
      form.acroForm.dict.set(PDFName.of('Fields'), fields);
    }
    fields.push(widgetRef);
  }

  private applyFieldValue(field: PDFField, value: string | boolean): void {
    if (field instanceof PDFTextField) {
      field.setText(typeof value === 'string' ? value : String(value));
      return;
    }
    if (field instanceof PDFCheckBox) {
      const checked =
        typeof value === 'boolean' ? value : value === 'true' || value === 'Yes' || value === '1';
      if (checked) {
        field.check();
      } else {
        field.uncheck();
      }
      return;
    }
    if (field instanceof PDFRadioGroup) {
      field.select(String(value));
      return;
    }
    if (field instanceof PDFDropdown || field instanceof PDFOptionList) {
      field.select(String(value));
    }
  }

  private extractFields(doc: PDFDocument): IAcroFormField[] {
    const pageRefToNumber = new Map<PDFRef, number>();
    const pages = doc.getPages();
    for (let i = 0; i < pages.length; i += 1) {
      const page = pages[i];
      if (page) {
        pageRefToNumber.set(page.ref, i + 1);
      }
    }

    const form = doc.getForm();
    const out: IAcroFormField[] = [];

    for (const field of form.getFields()) {
      const name = field.getName();
      const widgets = field.acroField.getWidgets();
      const firstWidget = widgets[0];
      const rect = firstWidget
        ? firstWidget.getRectangle()
        : { x: 72, y: 700, width: 140, height: 24 };

      const pageRef = firstWidget?.P();
      let pageNumber = (pageRef ? pageRefToNumber.get(pageRef) : undefined) ?? 1;
      if (!pageRef) {
        pageNumber = this.findWidgetPageNumber(pages, firstWidget?.dict) ?? 1;
      }

      const { type, value, options } = this.readFieldState(field, name);
      out.push({
        id: name,
        name,
        type,
        pageNumber,
        bbox: { x: rect.x, y: rect.y, width: rect.width, height: rect.height },
        required: field.isRequired(),
        value,
        ...(options ? { options } : {}),
      });
    }

    return out;
  }

  private findWidgetPageNumber(pages: readonly PDFPage[], widgetDict?: PDFDict): number | undefined {
    if (!widgetDict) return undefined;
    for (let i = 0; i < pages.length; i += 1) {
      const page = pages[i];
      const annots = page?.node.Annots();
      if (!annots) continue;
      for (let j = 0; j < annots.size(); j += 1) {
        const candidate = annots.lookupMaybe(j, PDFDict);
        if (candidate === widgetDict) {
          return i + 1;
        }
      }
    }
    return undefined;
  }

  private readFieldState(
    field: PDFField,
    name: string,
  ): {
    readonly type: FormFieldType;
    readonly value: string | boolean;
    readonly options?: readonly string[];
  } {
    if (field instanceof PDFTextField) {
      const isDate = name.toLowerCase().includes('date');
      return { type: isDate ? 'date' : 'text', value: field.getText() ?? '' };
    }
    if (field instanceof PDFCheckBox) {
      return { type: 'checkbox', value: field.isChecked() };
    }
    if (field instanceof PDFRadioGroup) {
      return {
        type: 'radio',
        value: field.getSelected() ?? '',
        options: field.getOptions(),
      };
    }
    if (field instanceof PDFDropdown || field instanceof PDFOptionList) {
      const selected = field.getSelected();
      return {
        type: 'dropdown',
        value: selected[0] ?? '',
        options: field.getOptions(),
      };
    }
    if (field instanceof PDFSignature) {
      const sigVal = field.acroField.dict.lookupMaybe(PDFName.of('V'), PDFDict);
      return {
        type: 'signature',
        value: sigVal ? 'Signed' : '',
      };
    }
    return { type: 'text', value: '' };
  }
}
