import { BookOpenCheck, Sigma, Table } from 'lucide-react';
import { useState } from 'react';
import type { IDocumentTab } from '@shared/domain';
import {
  Badge,
  Button,
  Input,
  Panel,
  PropertyRow,
  Select,
  Tabs,
  Textarea,
  ToolWorkspace,
} from '@renderer/design-system';

export interface IScholarToolsScreenProps {
  readonly activeTab?: IDocumentTab | null;
  readonly isRealPdf?: boolean;
  readonly onBack: () => void;
}

export function ScholarToolsScreen({
  activeTab,
  isRealPdf = false,
  onBack,
}: IScholarToolsScreenProps): JSX.Element {
  const [citationFormat, setCitationFormat] = useState<'bibtex' | 'apa' | 'mla'>('bibtex');
  const [citationOut, setCitationOut] = useState('');
  const [tablePage, setTablePage] = useState(String(activeTab?.currentPage ?? 1));
  const [csvOut, setCsvOut] = useState('');
  const [mathInput, setMathInput] = useState('∑_(i=1)^n x_i / n = √(α + β)');
  const [latexOut, setLatexOut] = useState('');
  const [busy, setBusy] = useState(false);

  const runCitation = async (): Promise<void> => {
    if (!isRealPdf || !activeTab?.filePath || !window.pdfStudio?.extras) {
      setCitationOut(
        `@article{pdfstudio2026,\n  title={${activeTab?.title ?? 'Sample Document'}},\n  author={PDF Studio},\n  year={2026}\n}`,
      );
      return;
    }
    setBusy(true);
    const res = await window.pdfStudio.extras.exportCitation({
      filePath: activeTab.filePath,
      format: citationFormat,
    });
    setBusy(false);
    setCitationOut(res.ok ? res.value : res.error.message);
  };

  const runTableToCsv = async (): Promise<void> => {
    const pageNum = Math.max(1, Number.parseInt(tablePage, 10) || 1);
    if (!isRealPdf || !activeTab?.filePath || !window.pdfStudio?.extras) {
      setCsvOut('Column A,Column B,Value\nItem 1,Active,120.00\nItem 2,Pending,84.50');
      return;
    }
    setBusy(true);
    const res = await window.pdfStudio.extras.extractTableToCsv({
      filePath: activeTab.filePath,
      pageNumber: pageNum,
    });
    setBusy(false);
    setCsvOut(res.ok ? res.value : res.error.message);
  };

  const runMathOcr = async (): Promise<void> => {
    if (!window.pdfStudio?.extras) {
      setLatexOut('\\sum _{i=1}^n \\frac{x_i}{n} = \\sqrt{\\alpha + \\beta}');
      return;
    }
    setBusy(true);
    const res = await window.pdfStudio.extras.mathOcrToLatex({
      rawExpression: mathInput.trim() || undefined,
      filePath: isRealPdf ? activeTab?.filePath : undefined,
      pageNumber: activeTab?.currentPage ?? 1,
    });
    setBusy(false);
    setLatexOut(res.ok ? res.value : res.error.message);
  };

  return (
    <ToolWorkspace
      title="Scholar & Data Tools"
      subtitle="BibTeX/APA/MLA citations, table-to-CSV extraction, and Math OCR to LaTeX"
      onBack={onBack}
    >
      <div className="mx-auto max-w-2xl">
        <Tabs defaultValue="citations">
          <Tabs.List className="mb-4">
            <Tabs.Trigger value="citations">Citations</Tabs.Trigger>
            <Tabs.Trigger value="table-csv">Table to CSV</Tabs.Trigger>
            <Tabs.Trigger value="math-ocr">Math OCR to LaTeX</Tabs.Trigger>
          </Tabs.List>

          <Tabs.Content value="citations">
            <Panel className="space-y-3 p-4" scrollable={false}>
              <PropertyRow
                label="Citation Format"
                control={
                  <Select
                    value={citationFormat}
                    onValueChange={(v) => setCitationFormat(v as 'bibtex' | 'apa' | 'mla')}
                  >
                    <Select.Trigger size="sm" className="w-36" aria-label="Citation format">
                      <Select.Value />
                    </Select.Trigger>
                    <Select.Content>
                      <Select.Item value="bibtex">BibTeX</Select.Item>
                      <Select.Item value="apa">APA 7th</Select.Item>
                      <Select.Item value="mla">MLA 9th</Select.Item>
                    </Select.Content>
                  </Select>
                }
              />
              <Button
                size="sm"
                variant="primary"
                leadingIcon={<BookOpenCheck size={14} />}
                disabled={busy}
                onClick={() => void runCitation()}
              >
                Generate Citation
              </Button>
              {citationOut ? (
                <Textarea readOnly size="sm" value={citationOut} className="min-h-[110px] font-mono text-xs" />
              ) : null}
            </Panel>
          </Tabs.Content>

          <Tabs.Content value="table-csv">
            <Panel className="space-y-3 p-4" scrollable={false}>
              <PropertyRow
                label="Target Page"
                control={
                  <Input
                    size="sm"
                    type="number"
                    min={1}
                    className="w-24"
                    aria-label="Table extraction page"
                    value={tablePage}
                    onChange={(e) => setTablePage(e.target.value)}
                  />
                }
              />
              <Button
                size="sm"
                variant="primary"
                leadingIcon={<Table size={14} />}
                disabled={busy}
                onClick={() => void runTableToCsv()}
              >
                Extract Table to CSV
              </Button>
              {csvOut ? (
                <Textarea readOnly size="sm" value={csvOut} className="min-h-[120px] font-mono text-xs" />
              ) : null}
            </Panel>
          </Tabs.Content>

          <Tabs.Content value="math-ocr">
            <Panel className="space-y-3 p-4" scrollable={false}>
              <Textarea
                size="sm"
                aria-label="Math expression input"
                value={mathInput}
                onChange={(e) => setMathInput(e.target.value)}
              />
              <Button
                size="sm"
                variant="primary"
                leadingIcon={<Sigma size={14} />}
                disabled={busy}
                onClick={() => void runMathOcr()}
              >
                Convert to LaTeX
              </Button>
              {latexOut ? (
                <div className="space-y-1">
                  <Badge variant="accent">LaTeX Output</Badge>
                  <Textarea readOnly size="sm" value={latexOut} className="font-mono text-xs" />
                </div>
              ) : null}
            </Panel>
          </Tabs.Content>
        </Tabs>
      </div>
    </ToolWorkspace>
  );
}
