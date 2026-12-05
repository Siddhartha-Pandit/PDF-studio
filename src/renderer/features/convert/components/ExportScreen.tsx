import { FileOutput } from 'lucide-react';
import { useState } from 'react';
import { Button, ProgressDialog, ToolCard, ToolWorkspace } from '@renderer/design-system';

export interface IExportScreenProps {
  readonly onBack: () => void;
}

const EXPORT_TARGETS = [
  { id: 'docx', title: 'Microsoft Word (.docx)', desc: 'Preserve paragraphs, tables, and headings' },
  { id: 'xlsx', title: 'Microsoft Excel (.xlsx)', desc: 'Extract detected tables to worksheets' },
  { id: 'pptx', title: 'PowerPoint (.pptx)', desc: 'Convert each PDF page into a slide' },
  { id: 'html', title: 'HTML5 Document', desc: 'Responsive web bundle with SVG text' },
  { id: 'png', title: 'PNG / JPEG Images', desc: 'Rasterize pages at 150 or 300 DPI' },
  { id: 'txt', title: 'Plain Text / Markdown', desc: 'Structured reading-order text export' },
];

export function ExportScreen({ onBack }: IExportScreenProps): JSX.Element {
  const [selected, setSelected] = useState('docx');
  const [exporting, setExporting] = useState(false);

  return (
    <ToolWorkspace
      title="Export PDF"
      subtitle="Convert PDF pages to Office, HTML, or image formats"
      onBack={onBack}
      actions={
        <Button
          size="sm"
          variant="primary"
          leadingIcon={<FileOutput size={14} />}
          onClick={() => setExporting(true)}
        >
          Export as {selected.toUpperCase()}
        </Button>
      }
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {EXPORT_TARGETS.map((target) => (
          <ToolCard
            key={target.id}
            title={target.title}
            description={target.desc}
            icon={<FileOutput size={18} />}
            badge={selected === target.id ? 'Selected' : undefined}
            onClick={() => setSelected(target.id)}
          />
        ))}
      </div>

      <ProgressDialog
        open={exporting}
        title={`Exporting to ${selected.toUpperCase()}`}
        message="Converting layout blocks in worker..."
        progress={58}
        onCancel={() => setExporting(false)}
      />
    </ToolWorkspace>
  );
}
