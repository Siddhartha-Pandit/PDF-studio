import { Plus, Send } from 'lucide-react';
import { useState } from 'react';
import { Badge, Button, Input, Panel, Textarea, ToolWorkspace } from '@renderer/design-system';

export interface IRequestSignaturesScreenProps {
  readonly onBack: () => void;
}

export function RequestSignaturesScreen({
  onBack,
}: IRequestSignaturesScreenProps): JSX.Element {
  const [recipients, setRecipients] = useState([
    { id: 's1', name: 'Elena Vance', email: 'elena@company.example', role: 'Signer 1' },
    { id: 's2', name: 'Marcus Chen', email: 'marcus@company.example', role: 'Signer 2' },
  ]);
  const [emailInput, setEmailInput] = useState('');
  const [sent, setSent] = useState(false);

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

  return (
    <ToolWorkspace
      title="Request Signatures"
      subtitle="Assign signing order and send signature packets"
      onBack={onBack}
      actions={
        <Button
          size="sm"
          variant="primary"
          leadingIcon={<Send size={14} />}
          onClick={() => setSent(true)}
        >
          Send Request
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
            defaultValue="Please review and sign Vendor_Agreement_v3.pdf at your earliest convenience."
          />
          {sent ? (
            <div className="mt-3">
              <Badge variant="accent">Signature request queued (mock)</Badge>
            </div>
          ) : null}
        </Panel>
      </div>
    </ToolWorkspace>
  );
}
