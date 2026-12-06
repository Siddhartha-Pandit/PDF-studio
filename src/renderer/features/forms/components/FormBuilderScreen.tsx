import { Check, FormInput, Layers, Plus, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { FormFieldType, IAcroFormField, IDocumentTab } from '@shared/domain';
import {
  Badge,
  Button,
  Checkbox,
  Input,
  Panel,
  PropertyRow,
  Select,
  ToolWorkspace,
} from '@renderer/design-system';

export interface IFormBuilderScreenProps {
  readonly activeTab: IDocumentTab | null;
  readonly isRealPdf: boolean;
  readonly onReloadFilePath?: (filePath: string) => Promise<void>;
  readonly onBack: () => void;
}

const SAMPLE_FIELDS: readonly IAcroFormField[] = [
  {
    id: 'f1',
    name: 'full_name',
    type: 'text',
    pageNumber: 1,
    bbox: { x: 72, y: 680, width: 200, height: 24 },
    required: true,
    value: 'Elena Vance',
  },
  {
    id: 'f2',
    name: 'agree_terms',
    type: 'checkbox',
    pageNumber: 1,
    bbox: { x: 72, y: 640, width: 18, height: 18 },
    required: true,
    value: true,
  },
  {
    id: 'f3',
    name: 'client_signature',
    type: 'signature',
    pageNumber: 3,
    bbox: { x: 72, y: 120, width: 180, height: 48 },
    required: true,
    value: '',
  },
];

export function FormBuilderScreen({
  activeTab,
  isRealPdf,
  onReloadFilePath,
  onBack,
}: IFormBuilderScreenProps): JSX.Element {
  const [fields, setFields] = useState<readonly IAcroFormField[]>(SAMPLE_FIELDS);
  const [nextType, setNextType] = useState<FormFieldType>('text');
  const [newName, setNewName] = useState('');
  const [pageNumber, setPageNumber] = useState('1');
  const [posX, setPosX] = useState('72');
  const [posY, setPosY] = useState('680');
  const [widthInput, setWidthInput] = useState('200');
  const [heightInput, setHeightInput] = useState('24');
  const [required, setRequired] = useState(false);
  const [optionsCsv, setOptionsCsv] = useState('Option A, Option B, Option C');
  const [draftValues, setDraftValues] = useState<Record<string, string | boolean>>({});
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const loadFields = useCallback(async (): Promise<void> => {
    const filePath = activeTab?.filePath;
    if (!isRealPdf || !activeTab || !filePath || !window.pdfStudio?.forms) {
      setFields(SAMPLE_FIELDS);
      return;
    }

    const res = await window.pdfStudio.forms.list({
      documentId: activeTab.id,
      filePath,
    });
    if (res.ok) {
      setFields(res.value);
      const nextDraft: Record<string, string | boolean> = {};
      for (const f of res.value) {
        nextDraft[f.name] = f.value;
      }
      setDraftValues(nextDraft);
    } else {
      setStatusMessage(res.error.message);
    }
  }, [activeTab, isRealPdf]);

  useEffect(() => {
    void loadFields();
  }, [loadFields]);

  const handleAddField = async (): Promise<void> => {
    const fieldName = newName.trim() || `${nextType}_field_${fields.length + 1}`;
    const targetPage = Math.max(1, Number.parseInt(pageNumber, 10) || 1);
    const parsedOptions =
      nextType === 'radio' || nextType === 'dropdown'
        ? optionsCsv
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : undefined;

    const targetX = Math.max(0, Number.parseFloat(posX) || 72);
    const targetY = Math.max(0, Number.parseFloat(posY) || Math.max(72, 700 - fields.length * 42));
    const targetW = Math.max(16, Number.parseFloat(widthInput) || (nextType === 'checkbox' ? 18 : 200));
    const targetH = Math.max(16, Number.parseFloat(heightInput) || (nextType === 'signature' ? 44 : 24));

    if (!isRealPdf || !activeTab?.filePath || !window.pdfStudio?.forms) {
      setFields((prev) => [
        ...prev,
        {
          id: `f-${Date.now()}`,
          name: fieldName,
          type: nextType,
          pageNumber: targetPage,
          bbox: { x: targetX, y: targetY, width: targetW, height: targetH },
          required,
          value: nextType === 'checkbox' ? false : '',
          ...(parsedOptions ? { options: parsedOptions } : {}),
        },
      ]);
      setNewName('');
      return;
    }

    setBusy(true);
    setStatusMessage(null);
    const res = await window.pdfStudio.forms.addField({
      documentId: activeTab.id,
      filePath: activeTab.filePath,
      name: fieldName,
      type: nextType,
      pageNumber: targetPage,
      bbox: {
        x: targetX,
        y: targetY,
        width: targetW,
        height: targetH,
      },
      required,
      ...(parsedOptions ? { options: parsedOptions } : {}),
    });
    setBusy(false);

    if (!res.ok) {
      setStatusMessage(res.error.message);
      return;
    }

    setNewName('');
    setStatusMessage(`Added AcroForm field "${res.value.name}" on Page ${res.value.pageNumber}.`);
    await loadFields();
    if (onReloadFilePath) {
      await onReloadFilePath(activeTab.filePath);
    }
  };

  const handleSetFieldValue = async (field: IAcroFormField): Promise<void> => {
    const nextValue = draftValues[field.name] ?? field.value;
    if (!isRealPdf || !activeTab?.filePath || !window.pdfStudio?.forms) {
      setFields((prev) => prev.map((f) => (f.name === field.name ? { ...f, value: nextValue } : f)));
      return;
    }

    setBusy(true);
    const res = await window.pdfStudio.forms.setField({
      documentId: activeTab.id,
      filePath: activeTab.filePath,
      fieldName: field.name,
      value: nextValue,
    });
    setBusy(false);

    if (!res.ok) {
      setStatusMessage(res.error.message);
      return;
    }
    setFields(res.value);
    setStatusMessage(`Saved value for "${field.name}".`);
    if (onReloadFilePath) {
      await onReloadFilePath(activeTab.filePath);
    }
  };

  const handleDeleteField = async (field: IAcroFormField): Promise<void> => {
    if (!isRealPdf || !activeTab?.filePath || !window.pdfStudio?.forms) {
      setFields((prev) => prev.filter((f) => f.name !== field.name));
      setStatusMessage(`Removed sample field "${field.name}".`);
      return;
    }

    setBusy(true);
    const res = await window.pdfStudio.forms.deleteField({
      documentId: activeTab.id,
      filePath: activeTab.filePath,
      fieldName: field.name,
    });
    setBusy(false);

    if (!res.ok) {
      setStatusMessage(res.error.message);
      return;
    }
    setFields(res.value);
    setStatusMessage(`Deleted AcroForm field "${field.name}".`);
    if (onReloadFilePath) {
      await onReloadFilePath(activeTab.filePath);
    }
  };

  const handleFlatten = async (): Promise<void> => {
    if (!isRealPdf || !activeTab?.filePath || !window.pdfStudio?.forms) {
      setStatusMessage('Sample mode: open a real PDF to flatten AcroForm fields.');
      return;
    }

    setBusy(true);
    const res = await window.pdfStudio.forms.flatten({
      documentId: activeTab.id,
      filePath: activeTab.filePath,
    });
    setBusy(false);

    if (!res.ok) {
      setStatusMessage(res.error.message);
      return;
    }
    setFields([]);
    setStatusMessage('Flattened all interactive form fields into page content.');
    if (onReloadFilePath) {
      await onReloadFilePath(activeTab.filePath);
    }
  };

  return (
    <ToolWorkspace
      title="Form Builder"
      subtitle="Create, fill, and flatten interactive AcroForm fields"
      onBack={onBack}
      actions={
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            leadingIcon={<Layers size={14} />}
            disabled={busy || fields.length === 0}
            onClick={() => void handleFlatten()}
          >
            Flatten Form
          </Button>
          <Button
            size="sm"
            variant="primary"
            leadingIcon={<Plus size={14} />}
            disabled={busy}
            onClick={() => void handleAddField()}
          >
            Add Field
          </Button>
        </div>
      }
    >
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Panel className="p-3 lg:col-span-2" scrollable={false}>
          <Panel.Header
            title="AcroForm Fields"
            subtitle={isRealPdf ? `${fields.length} live PDF fields` : 'Sample preview fields'}
          />
          <div className="mt-3 space-y-2">
            {fields.length === 0 ? (
              <p className="rounded-control border border-default bg-page p-4 text-sm text-muted">
                No AcroForm fields found. Add fields on the right to build an interactive PDF form.
              </p>
            ) : (
              fields.map((field) => {
                const draftVal = draftValues[field.name] ?? field.value;
                return (
                  <div
                    key={field.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-control border border-default bg-page px-3 py-2 text-sm text-primary"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 font-medium">
                        <FormInput size={14} />
                        <span className="truncate">{field.name}</span>
                        <Badge variant="neutral">{field.type}</Badge>
                        <Badge variant="outline">p.{field.pageNumber}</Badge>
                        {field.required ? <Badge variant="accent">Required</Badge> : null}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      {field.type !== 'signature' ? (
                        <>
                          {field.type === 'checkbox' ? (
                            <Checkbox
                              aria-label={`Value for ${field.name}`}
                              checked={Boolean(draftVal)}
                              onCheckedChange={(c) =>
                                setDraftValues((prev) => ({ ...prev, [field.name]: Boolean(c) }))
                              }
                            />
                          ) : field.options && field.options.length > 0 ? (
                            <Select
                              value={String(draftVal || field.options[0] || '')}
                              onValueChange={(v) =>
                                setDraftValues((prev) => ({ ...prev, [field.name]: v }))
                              }
                            >
                              <Select.Trigger size="sm" className="w-36" aria-label={field.name}>
                                <Select.Value />
                              </Select.Trigger>
                              <Select.Content>
                                {field.options.map((opt) => (
                                  <Select.Item key={opt} value={opt}>
                                    {opt}
                                  </Select.Item>
                                ))}
                              </Select.Content>
                            </Select>
                          ) : (
                            <Input
                              size="sm"
                              className="w-40"
                              aria-label={`Value for ${field.name}`}
                              value={String(draftVal ?? '')}
                              onChange={(e) =>
                                setDraftValues((prev) => ({
                                  ...prev,
                                  [field.name]: e.target.value,
                                }))
                              }
                            />
                          )}
                          <Button
                            size="sm"
                            variant="secondary"
                            leadingIcon={<Check size={13} />}
                            disabled={busy}
                            onClick={() => void handleSetFieldValue(field)}
                          >
                            Save
                          </Button>
                        </>
                      ) : (
                        <Badge variant={field.value ? 'accent' : 'outline'}>
                          {field.value ? 'Signed' : 'Unsigned'}
                        </Badge>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Delete field ${field.name}`}
                        disabled={busy}
                        onClick={() => void handleDeleteField(field)}
                      >
                        <Trash2 size={13} />
                      </Button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
          {statusMessage ? (
            <p className="mt-3 text-xs font-medium text-accent">{statusMessage}</p>
          ) : null}
        </Panel>

        <Panel className="p-3" scrollable={false}>
          <Panel.Header title="New Field Definition" />
          <div className="mt-2 space-y-2">
            <PropertyRow
              label="Type"
              control={
                <Select value={nextType} onValueChange={(v) => setNextType(v as FormFieldType)}>
                  <Select.Trigger aria-label="New field type" size="sm" className="w-36">
                    <Select.Value />
                  </Select.Trigger>
                  <Select.Content>
                    <Select.Item value="text">Text Field</Select.Item>
                    <Select.Item value="checkbox">Checkbox</Select.Item>
                    <Select.Item value="radio">Radio Group</Select.Item>
                    <Select.Item value="dropdown">Dropdown</Select.Item>
                    <Select.Item value="date">Date Picker</Select.Item>
                    <Select.Item value="signature">Signature</Select.Item>
                  </Select.Content>
                </Select>
              }
            />
            <PropertyRow
              label="Field Name"
              control={
                <Input
                  size="sm"
                  className="w-36"
                  aria-label="New field name"
                  placeholder="e.g. signer_title"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                />
              }
            />
            <PropertyRow
              label="Page"
              control={
                <Input
                  size="sm"
                  className="w-20"
                  type="number"
                  min={1}
                  aria-label="Field page number"
                  value={pageNumber}
                  onChange={(e) => setPageNumber(e.target.value)}
                />
              }
            />
            {nextType === 'radio' || nextType === 'dropdown' ? (
              <PropertyRow
                label="Options"
                control={
                  <Input
                    size="sm"
                    className="w-36"
                    aria-label="Field options"
                    value={optionsCsv}
                    onChange={(e) => setOptionsCsv(e.target.value)}
                  />
                }
              />
            ) : null}
            <PropertyRow
              label="X / Y (pt)"
              control={
                <div className="flex items-center gap-1.5">
                  <Input
                    size="sm"
                    type="number"
                    className="w-16"
                    aria-label="Field X coordinate"
                    value={posX}
                    onChange={(e) => setPosX(e.target.value)}
                  />
                  <Input
                    size="sm"
                    type="number"
                    className="w-16"
                    aria-label="Field Y coordinate"
                    value={posY}
                    onChange={(e) => setPosY(e.target.value)}
                  />
                </div>
              }
            />
            <PropertyRow
              label="W / H (pt)"
              control={
                <div className="flex items-center gap-1.5">
                  <Input
                    size="sm"
                    type="number"
                    min={16}
                    className="w-16"
                    aria-label="Field width"
                    value={widthInput}
                    onChange={(e) => setWidthInput(e.target.value)}
                  />
                  <Input
                    size="sm"
                    type="number"
                    min={16}
                    className="w-16"
                    aria-label="Field height"
                    value={heightInput}
                    onChange={(e) => setHeightInput(e.target.value)}
                  />
                </div>
              }
            />
            <PropertyRow
              label="Required"
              control={
                <Checkbox
                  aria-label="Field required"
                  checked={required}
                  onCheckedChange={(c) => setRequired(Boolean(c))}
                />
              }
            />
          </div>
        </Panel>
      </div>
    </ToolWorkspace>
  );
}
