import { ScanText } from 'lucide-react';
import { useState } from 'react';
import {
  Badge,
  Button,
  Panel,
  ProgressDialog,
  PropertyRow,
  Select,
  Switch,
  ToolWorkspace,
} from '@renderer/design-system';

export interface IOcrScreenProps {
  readonly onBack: () => void;
}

export function OcrScreen({ onBack }: IOcrScreenProps): JSX.Element {
  const [language, setLanguage] = useState('eng');
  const [searchableImage, setSearchableImage] = useState(true);
  const [running, setRunning] = useState(false);

  return (
    <ToolWorkspace
      title="OCR Text Recognition"
      subtitle="Recognize scanned pages in an isolated Tesseract worker"
      onBack={onBack}
      actions={
        <Button
          size="sm"
          variant="primary"
          leadingIcon={<ScanText size={14} />}
          onClick={() => setRunning(true)}
        >
          Recognize Text
        </Button>
      }
    >
      <Panel className="mx-auto max-w-xl p-4" scrollable={false}>
        <PropertyRow
          label="Primary Language"
          control={
            <Select value={language} onValueChange={setLanguage}>
              <Select.Trigger aria-label="OCR Language" size="sm" className="w-40">
                <Select.Value />
              </Select.Trigger>
              <Select.Content>
                <Select.Item value="eng">English (eng)</Select.Item>
                <Select.Item value="deu">German (deu)</Select.Item>
                <Select.Item value="fra">French (fra)</Select.Item>
                <Select.Item value="jpn">Japanese (jpn)</Select.Item>
              </Select.Content>
            </Select>
          }
        />
        <PropertyRow
          label="Embed Searchable Text Layer"
          control={
            <Switch
              size="sm"
              checked={searchableImage}
              aria-label="Embed Searchable Text Layer"
              onCheckedChange={setSearchableImage}
            />
          }
        />
        <div className="mt-2">
          <Badge variant="neutral">Pages 1–6 queued • 300 DPI</Badge>
        </div>
      </Panel>

      <ProgressDialog
        open={running}
        title="Running OCR Worker"
        message={`Recognizing ${language.toUpperCase()} text on page 2 of 6...`}
        progress={34}
        onCancel={() => setRunning(false)}
      />
    </ToolWorkspace>
  );
}
