import { FileCheck, Wrench } from 'lucide-react';
import { useState } from 'react';
import type { IDocumentTab, IPreflightReport, PreflightStandard } from '@shared/domain';
import {
  Badge,
  Button,
  Panel,
  PropertyRow,
  Select,
  ToolWorkspace,
} from '@renderer/design-system';

export interface IPreflightScreenProps {
  readonly activeTab?: IDocumentTab | null;
  readonly isRealPdf?: boolean;
  readonly onReloadFilePath?: (filePath: string) => Promise<void>;
  readonly onBack: () => void;
}

export function PreflightScreen({
  activeTab,
  isRealPdf = false,
  onReloadFilePath,
  onBack,
}: IPreflightScreenProps): JSX.Element {
  const [profile, setProfile] = useState<PreflightStandard>('pdfa-2b');
  const [report, setReport] = useState<IPreflightReport | null>(null);
  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleValidate = async (): Promise<void> => {
    if (!isRealPdf || !activeTab?.filePath || !window.pdfStudio?.pro) {
      setReport({
        standard: profile,
        compliant: true,
        issues: [],
      });
      setStatusMessage('Sample mode: open a real PDF via Ctrl+O to inspect PDF/A-X-E compliance.');
      return;
    }

    setBusy(true);
    setStatusMessage(null);
    const res = await window.pdfStudio.pro.preflightValidate({
      documentId: activeTab.id,
      filePath: activeTab.filePath,
      standard: profile,
    });
    setBusy(false);

    if (!res.ok) {
      setStatusMessage(res.error.message);
      return;
    }
    setReport(res.value);
  };

  const handleAutoFix = async (): Promise<void> => {
    if (!isRealPdf || !activeTab?.filePath || !window.pdfStudio?.pro) {
      setReport({ standard: profile, compliant: true, issues: [] });
      setStatusMessage('Sample mode: compliant preview.');
      return;
    }

    setBusy(true);
    setStatusMessage(null);
    const res = await window.pdfStudio.pro.preflightAutoFix({
      documentId: activeTab.id,
      filePath: activeTab.filePath,
      standard: profile,
    });
    setBusy(false);

    if (!res.ok) {
      setStatusMessage(res.error.message);
      return;
    }

    setReport(res.value.report);
    setStatusMessage(
      res.value.report.compliant
        ? `Auto-fixed and verified ${profile.toUpperCase()} compliance.`
        : `Auto-fix applied; ${res.value.report.issues.length} remaining notice(s).`,
    );
    if (onReloadFilePath) {
      await onReloadFilePath(res.value.outputPath);
    }
  };

  return (
    <ToolWorkspace
      title="Preflight"
      subtitle="Verify and auto-fix PDF/A, PDF/X, PDF/E, and PDF/UA standards compliance"
      onBack={onBack}
      actions={
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="secondary"
            leadingIcon={<FileCheck size={14} />}
            disabled={busy}
            onClick={() => void handleValidate()}
          >
            Validate
          </Button>
          <Button
            size="sm"
            variant="primary"
            leadingIcon={<Wrench size={14} />}
            disabled={busy}
            onClick={() => void handleAutoFix()}
          >
            Analyze &amp; Fix
          </Button>
        </div>
      }
    >
      <Panel className="mx-auto max-w-xl space-y-3 p-4" scrollable={false}>
        <PropertyRow
          label="Validation Profile"
          control={
            <Select
              value={profile}
              onValueChange={(v) => setProfile(v as PreflightStandard)}
            >
              <Select.Trigger aria-label="Preflight profile" size="sm" className="w-52">
                <Select.Value />
              </Select.Trigger>
              <Select.Content>
                <Select.Item value="pdfa-2b">PDF/A-2b (Archival)</Select.Item>
                <Select.Item value="pdfx-4">PDF/X-4 (Print)</Select.Item>
                <Select.Item value="pdfe-1">PDF/E-1 (Engineering)</Select.Item>
                <Select.Item value="pdfua-1">PDF/UA-1 (Accessibility)</Select.Item>
              </Select.Content>
            </Select>
          }
        />

        {report ? (
          <div className="space-y-2 rounded-control border border-default bg-panel p-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-primary">
                Profile: {report.standard.toUpperCase()}
              </span>
              <Badge variant={report.compliant ? 'accent' : 'outline'}>
                {report.compliant ? 'Compliant' : `${report.issues.length} issue(s)`}
              </Badge>
            </div>
            {report.issues.length === 0 ? (
              <p className="text-secondary">All checked profile rules passed.</p>
            ) : (
              report.issues.map((issue) => (
                <div
                  key={`${issue.code}-${issue.pageNumber ?? 0}`}
                  className="flex items-center justify-between gap-2 rounded-xs border border-default bg-surface px-2.5 py-1.5"
                >
                  <div>
                    <p className="font-medium text-primary">{issue.message}</p>
                    <p className="text-muted">
                      {issue.code}
                      {issue.pageNumber ? ` • Page ${issue.pageNumber}` : ''}
                    </p>
                  </div>
                  <Badge variant={issue.severity === 'error' ? 'accent' : 'neutral'}>
                    {issue.severity}
                  </Badge>
                </div>
              ))
            )}
          </div>
        ) : (
          <div className="space-y-2 rounded-control border border-default bg-panel p-3 text-xs">
            <div className="flex items-center justify-between">
              <span>Embedded fonts, XMP metadata &amp; OutputIntent</span>
              <Badge variant="neutral">Pending</Badge>
            </div>
          </div>
        )}

        {statusMessage ? <Badge variant="accent">{statusMessage}</Badge> : null}
      </Panel>
    </ToolWorkspace>
  );
}
