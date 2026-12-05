import { FormInput, Plus } from 'lucide-react';
import { useState } from 'react';
import type { FormFieldType, IFormFieldItem } from '@shared/domain';
import {
  Badge,
  Button,
  Checkbox,
  Panel,
  PropertyRow,
  Select,
  ToolWorkspace,
} from '@renderer/design-system';

export interface IFormBuilderScreenProps {
  readonly onBack: () => void;
}

export function FormBuilderScreen({ onBack }: IFormBuilderScreenProps): JSX.Element {
  const [fields, setFields] = useState<readonly IFormFieldItem[]>([
    { id: 'f1', name: 'full_name', type: 'text', pageNumber: 1, required: true },
    { id: 'f2', name: 'agree_terms', type: 'checkbox', pageNumber: 1, required: true },
    { id: 'f3', name: 'client_signature', type: 'signature', pageNumber: 3, required: true },
  ]);
  const [nextType, setNextType] = useState<FormFieldType>('text');

  const addField = (): void => {
    setFields((prev) => [
      ...prev,
      {
        id: `f-${Date.now()}`,
        name: `${nextType}_field_${prev.length + 1}`,
        type: nextType,
        pageNumber: 1,
        required: false,
      },
    ]);
  };

  return (
    <ToolWorkspace
      title="Form Builder"
      subtitle="Create interactive AcroForm fields"
      onBack={onBack}
      actions={
        <div className="flex items-center gap-2">
          <Select value={nextType} onValueChange={(v) => setNextType(v as FormFieldType)}>
            <Select.Trigger aria-label="New field type" size="sm" className="w-32">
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
          <Button
            size="sm"
            variant="primary"
            leadingIcon={<Plus size={14} />}
            onClick={addField}
          >
            Add Field
          </Button>
        </div>
      }
    >
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Panel className="p-3 lg:col-span-2" scrollable={false}>
          <Panel.Header title="Form Canvas" subtitle="Interactive fields layout" />
          <div className="mt-3 space-y-2">
            {fields.map((field) => (
              <div
                key={field.id}
                className="flex items-center justify-between rounded-control border border-default bg-page px-3 py-2 text-sm text-primary"
              >
                <span className="inline-flex items-center gap-2 font-medium">
                  <FormInput size={14} />
                  {field.name}
                </span>
                <div className="flex items-center gap-2">
                  <Badge variant="neutral">{field.type}</Badge>
                  <Badge variant={field.required ? 'accent' : 'outline'}>
                    {field.required ? 'Required' : 'Optional'}
                  </Badge>
                </div>
              </div>
            ))}
          </div>
        </Panel>

        <Panel className="p-3" scrollable={false}>
          <Panel.Header title="Field Properties" />
          <PropertyRow
            label="Auto-detect fields"
            control={<Checkbox defaultChecked aria-label="Auto-detect fields" />}
          />
          <PropertyRow
            label="Highlight fields"
            control={<Checkbox defaultChecked aria-label="Highlight fields" />}
          />
        </Panel>
      </div>
    </ToolWorkspace>
  );
}
