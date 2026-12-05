import { FileCheck2, Plus, Send } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { IDocumentTab, ISignatureRecord } from '@shared/domain';
import { Badge, Button, Input, Panel, Textarea, ToolWorkspace } from '@renderer/design-system';

export interface IRequestSignaturesScreenProps {
  readonly activeTab: IDocumentTab | null;
  readonly isRealPdf: boolean;
  readonly onReloadFilePath?: (filePath: string) => Promise<void>;
  readonly onBack: () => void;
}

export function RequestSignaturesScreen({
  activeTab,
  isRealPdf,
  onReloadFilePath,
  onBack,
}: IRequestSignaturesScreenProps): JSX.Element {
  const [recipients, setRecipients] = useState([
    { id: 's1', name: 'Elena Vance', email: 'elena@company.example', role: 'Signer 1' },
    { id: 's2', name: 'Marcus Chen', email: 'marcus@company.example', role: 'Signer 2' },
  ]);
  const [emailInput, setEmailInput] = useState('');
  const [message, setMessage] = useState(
    'Please review and sign this agreement at your earliest convenience.',
  );
  const [signatures, setSignatures] = useState<readonly ISignatureRecord[]>([]);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadSignatures = useCallback(async (): Promise<void> => {
    const filePath = activeTab?.filePath;
    if (!isRealPdf || !activeTab || !filePath || !window.pdfStudio?.security) {
      setSignatures([]);
      return;
    }
    const res = await window.pdfStudio.security.listSignatures({
      documentId: activeTab.id,
      filePath,
    });
    if (res.ok) setSignatures(res.value);
  }, [activeTab, isRealPdf]);

  useEffect(() => {
    void loadSignatures();
  }, [loadSignatures]);

  const addRecipient = (): void => {
    if (!emailInput.trim()) return;
    setRecipients((prev) => [
      ...prev,
      {
        id: `s-${Date.now()}`,
        name: emailInput.split('@')[0] ?? 'Signer',
        email: emailInput.trim(),
        role: `Signer ${prev.length + 1}`,
      },
    ]);
    setEmailInput('');
  };

  const handlePrepareAndSignPacket = async (): Promise<void> => {
    if (!isRealPdf || !activeTab?.filePath || !window.pdfStudio?.security) {
      setStatusMessage('Signature packet prepared for sample preview.');
      return;
    }

    const firstSigner = recipients[0];
    setBusy(true);
    const res = await window.pdfStudio.security.signDocument({
      documentId: activeTab.id,
      filePath: activeTab.filePath,
      passphrase: '',
      reason: message.trim() || 'Signature packet initiation',
      commonName: firstSigner?.name ?? 'Packet Initiator',
      visualRect: {
        pageNumber: activeTab.currentPage || 1,
        bbox: { x: 72, y: 40 + signatures.length * 56, width: 210, height: 46 },
      },
    });
    setBusy(false);

    if (!res.ok) {
      setStatusMessage(res.error.message);
      return;
    }

    setStatusMessage(
      `Signed packet incrementally as "${res.value.signature.signerName}". Ready for ${recipients.length} recipient(s).`,
    );
    await loadSignatures();
    if (onReloadFilePath) {
      await onReloadFilePath(res.value.outputPath);
    }
  };

  return (
    <ToolWorkspace
      title="Request Signatures"
      subtitle="Assign signing order and stamp sequential incremental certificate fields"
      onBack={onBack}
      actions={
        <Button
          size="sm"
          variant="primary"
          leadingIcon={<Send size={14} />}
          disabled={busy}
          onClick={() => void handlePrepareAndSignPacket()}
        >
          Sign & Prepare Packet
        </Button>
      }
    >
      <div className="mx-auto max-w-2xl space-y-4">
        <Panel className="p-4" scrollable={false}>
          <Panel.Header title="Recipients" subtitle="Ordered signing workflow" />
          <div className="mt-3 flex gap-2">
            <Input
              aria-label="Recipient email"
              placeholder="signer@company.example"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
            />
            <Button variant="secondary" leadingIcon={<Plus size={14} />} onClick={addRecipient}>
              Add
            </Button>
          </div>
          <div className="mt-3 space-y-2">
            {recipients.map((rec) => (
              <div
                key={rec.id}
                className="flex items-center justify-between rounded-control border border-default bg-surface px-3 py-2 text-sm"
              >
                <div>
                  <p className="font-medium text-primary">{rec.name}</p>
                  <p className="text-xs text-muted">{rec.email}</p>
                </div>
                <Badge variant="neutral">{rec.role}</Badge>
              </div>
            ))}
          </div>
          <Textarea
            className="mt-3"
            size="sm"
            aria-label="Message to signers"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
          />
          {signatures.length > 0 ? (
            <div className="mt-3 space-y-1.5 border-t border-default pt-3">
              <p className="flex items-center gap-1.5 text-xs font-medium text-muted">
                <FileCheck2 size={13} /> Verified Signatures Already on Document
              </p>
              {signatures.map((sig) => (
                <div
                  key={sig.id}
                  className="flex items-center justify-between rounded-control border border-default bg-page px-3 py-1.5 text-xs"
                >
                  <span className="text-primary">{sig.signerName}</span>
                  <Badge variant={sig.valid ? 'accent' : 'outline'}>
                    {sig.valid ? 'Valid' : 'Invalid'}
                  </Badge>
                </div>
              ))}
            </div>
          ) : null}
          {statusMessage ? (
            <div className="mt-3">
              <Badge variant="accent">{statusMessage}</Badge>
            </div>
          ) : null}
        </Panel>
      </div>
    </ToolWorkspace>
  );
}
