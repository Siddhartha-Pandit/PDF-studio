import { Hash, Lock, ShieldAlert, Unlock } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { IDocumentTab } from '@shared/domain';
import {
  Badge,
  Button,
  Input,
  Panel,
  PropertyRow,
  Select,
  Switch,
  Tabs,
  ToolWorkspace,
} from '@renderer/design-system';

export interface IProtectScreenProps {
  readonly activeTab: IDocumentTab | null;
  readonly isRealPdf: boolean;
  readonly onOpenOutputFile?: (filePath: string) => Promise<void>;
  readonly onBack: () => void;
}

export function ProtectScreen({
  activeTab,
  isRealPdf,
  onOpenOutputFile,
  onBack,
}: IProtectScreenProps): JSX.Element {
  const [section, setSection] = useState('encrypt');

  // Encrypt / Decrypt state
  const [encryption, setEncryption] = useState<'aes-256' | 'aes-128'>('aes-256');
  const [userPassword, setUserPassword] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [unlockPassword, setUnlockPassword] = useState('');
  const [allowPrint, setAllowPrint] = useState(true);
  const [allowCopy, setAllowCopy] = useState(false);
  const [allowModify, setAllowModify] = useState(false);

  // Sanitize state
  const [removeMetadata, setRemoveMetadata] = useState(true);
  const [removeJavaScript, setRemoveJavaScript] = useState(true);
  const [removeEmbeddedFiles, setRemoveEmbeddedFiles] = useState(true);
  const [removeHiddenLayers, setRemoveHiddenLayers] = useState(true);

  // Bates Numbering state
  const [batesPrefix, setBatesPrefix] = useState('DOC-');
  const [batesStart, setBatesStart] = useState('1');
  const [batesDigits, setBatesDigits] = useState('6');
  const [batesPosition, setBatesPosition] = useState<
    'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'
  >('bottom-right');
  const [batesRange, setBatesRange] = useState('');

  const [busy, setBusy] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [encryptionStatus, setEncryptionStatus] = useState<{
    readonly encrypted: boolean;
    readonly algorithm?: string;
  } | null>(null);

  useEffect(() => {
    const filePath = activeTab?.filePath;
    if (!isRealPdf || !filePath || !window.pdfStudio?.security?.inspectSecurity) {
      setEncryptionStatus(null);
      return;
    }
    let cancelled = false;
    void window.pdfStudio.security.inspectSecurity({ filePath }).then((res) => {
      if (!cancelled && res.ok) {
        setEncryptionStatus(res.value);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activeTab?.filePath, isRealPdf]);

  const pickSavePath = async (suffix: string): Promise<string | null> => {
    if (!activeTab || !window.pdfStudio?.editing) return null;
    const stem = activeTab.title.replace(/\.pdf$/i, '');
    const picked = await window.pdfStudio.editing.pickSavePdf(`${stem}-${suffix}.pdf`);
    return picked.ok ? picked.value : null;
  };

  const handleEncrypt = async (): Promise<void> => {
    if (!isRealPdf || !activeTab?.filePath || !window.pdfStudio?.security) {
      setStatusMessage('Sample mode: open a real PDF via Ctrl+O to encrypt.');
      return;
    }
    const effectiveOwner = ownerPassword.trim() || userPassword.trim();
    if (!effectiveOwner) {
      setStatusMessage('Enter an Owner Password or Document Open Password.');
      return;
    }
    const outputPath = await pickSavePath('protected');
    if (!outputPath) return;

    setBusy(true);
    setStatusMessage(null);
    const res = await window.pdfStudio.security.encryptDocument({
      documentId: activeTab.id,
      filePath: activeTab.filePath,
      ...(userPassword.trim() ? { userPassword: userPassword.trim() } : {}),
      ownerPassword: effectiveOwner,
      algorithm: encryption,
      allowPrinting: allowPrint,
      allowCopying: allowCopy,
      allowModifying: allowModify,
      outputPath,
    });
    setBusy(false);

    setStatusMessage(res.ok ? `Encrypted PDF saved to ${res.value}` : res.error.message);
  };

  const handleDecrypt = async (): Promise<void> => {
    if (!isRealPdf || !activeTab?.filePath || !window.pdfStudio?.security) {
      setStatusMessage('Open an encrypted PDF via Ctrl+O to unlock it.');
      return;
    }
    const outputPath = await pickSavePath('unlocked');
    if (!outputPath) return;

    setBusy(true);
    setStatusMessage(null);
    const res = await window.pdfStudio.security.decryptDocument({
      filePath: activeTab.filePath,
      password: unlockPassword,
      outputPath,
    });
    setBusy(false);

    if (!res.ok) {
      setStatusMessage(res.error.message);
      return;
    }
    setStatusMessage(`Decrypted PDF saved to ${res.value.outputPath}`);
    if (onOpenOutputFile) {
      await onOpenOutputFile(res.value.outputPath);
    }
  };

  const handleSanitize = async (): Promise<void> => {
    if (!isRealPdf || !activeTab?.filePath || !window.pdfStudio?.security) {
      setStatusMessage('Sample mode: open a real PDF via Ctrl+O to sanitize.');
      return;
    }
    const outputPath = await pickSavePath('sanitized');
    if (!outputPath) return;

    setBusy(true);
    setStatusMessage(null);
    const res = await window.pdfStudio.security.sanitizeDocument({
      documentId: activeTab.id,
      filePath: activeTab.filePath,
      removeMetadata,
      removeJavaScript,
      removeEmbeddedFiles,
      removeHiddenLayers,
      outputPath,
    });
    setBusy(false);

    if (!res.ok) {
      setStatusMessage(res.error.message);
      return;
    }
    setStatusMessage(`Sanitized PDF saved to ${res.value}`);
    if (onOpenOutputFile) {
      await onOpenOutputFile(res.value);
    }
  };

  const handleBates = async (): Promise<void> => {
    if (!isRealPdf || !activeTab?.filePath || !window.pdfStudio?.security) {
      setStatusMessage('Sample mode: open a real PDF via Ctrl+O to stamp Bates numbers.');
      return;
    }
    const outputPath = await pickSavePath('bates');
    if (!outputPath) return;

    setBusy(true);
    setStatusMessage(null);
    const res = await window.pdfStudio.security.applyBatesNumbering({
      documentId: activeTab.id,
      filePath: activeTab.filePath,
      prefix: batesPrefix,
      startNumber: Math.max(0, Number.parseInt(batesStart, 10) || 1),
      digits: Math.min(10, Math.max(3, Number.parseInt(batesDigits, 10) || 6)),
      position: batesPosition,
      ...(batesRange.trim() ? { pageRange: batesRange.trim() } : {}),
      outputPath,
    });
    setBusy(false);

    if (!res.ok) {
      setStatusMessage(res.error.message);
      return;
    }
    setStatusMessage(`Bates-numbered PDF saved to ${res.value}`);
    if (onOpenOutputFile) {
      await onOpenOutputFile(res.value);
    }
  };

  return (
    <ToolWorkspace
      title="Protect, Sanitize & Bates"
      subtitle="AES-256 encryption/unlock, hidden-data sanitization, and legal Bates stamping"
      onBack={onBack}
    >
      <div className="mx-auto max-w-2xl space-y-4">
        <Tabs value={section} onValueChange={setSection}>
          <Tabs.List>
            <Tabs.Trigger value="encrypt">Encrypt & Unlock</Tabs.Trigger>
            <Tabs.Trigger value="sanitize">Sanitize</Tabs.Trigger>
            <Tabs.Trigger value="bates">Bates Numbering</Tabs.Trigger>
          </Tabs.List>

          <Tabs.Content value="encrypt">
            <Panel className="space-y-4 p-4" scrollable={false}>
              <Panel.Header
                title="Password & Permissions"
                subtitle="ISO 32000 AES-256 or legacy 128-bit RC4 protection"
                actions={
                  <div className="flex items-center gap-2">
                    {encryptionStatus ? (
                      <Badge variant={encryptionStatus.encrypted ? 'accent' : 'outline'}>
                        {encryptionStatus.encrypted
                          ? `Encrypted (${encryptionStatus.algorithm ?? 'PDF'})`
                          : 'Unencrypted'}
                      </Badge>
                    ) : null}
                    <Button
                      size="sm"
                      variant="primary"
                      leadingIcon={<Lock size={14} />}
                      disabled={busy}
                      onClick={() => void handleEncrypt()}
                    >
                      Encrypt & Save As
                    </Button>
                  </div>
                }
              />
              <div className="space-y-3">
                <PropertyRow
                  label="Encryption Level"
                  control={
                    <Select
                      value={encryption}
                      onValueChange={(v) => setEncryption(v as 'aes-256' | 'aes-128')}
                    >
                      <Select.Trigger aria-label="Encryption Level" size="sm" className="w-48">
                        <Select.Value />
                      </Select.Trigger>
                      <Select.Content>
                        <Select.Item value="aes-256">AES-256 (PDF 2.0)</Select.Item>
                        <Select.Item value="aes-128">128-bit Compatibility</Select.Item>
                      </Select.Content>
                    </Select>
                  }
                />
                <PropertyRow
                  label="Document Open Password"
                  control={
                    <Input
                      type="password"
                      size="sm"
                      placeholder="Optional"
                      className="w-48"
                      value={userPassword}
                      onChange={(e) => setUserPassword(e.target.value)}
                    />
                  }
                />
                <PropertyRow
                  label="Owner Permissions Password"
                  control={
                    <Input
                      type="password"
                      size="sm"
                      placeholder="Required if restricting"
                      className="w-48"
                      value={ownerPassword}
                      onChange={(e) => setOwnerPassword(e.target.value)}
                    />
                  }
                />
                <PropertyRow
                  label="Allow Printing"
                  control={
                    <Switch
                      size="sm"
                      checked={allowPrint}
                      aria-label="Allow Printing"
                      onCheckedChange={setAllowPrint}
                    />
                  }
                />
                <PropertyRow
                  label="Allow Copying Text"
                  control={
                    <Switch
                      size="sm"
                      checked={allowCopy}
                      aria-label="Allow Copying Text"
                      onCheckedChange={setAllowCopy}
                    />
                  }
                />
                <PropertyRow
                  label="Allow Modifying"
                  control={
                    <Switch
                      size="sm"
                      checked={allowModify}
                      aria-label="Allow Modifying"
                      onCheckedChange={setAllowModify}
                    />
                  }
                />
              </div>

              <div className="border-t border-default pt-3">
                <PropertyRow
                  label="Decrypt Protected PDF"
                  control={
                    <div className="flex items-center gap-2">
                      <Input
                        type="password"
                        size="sm"
                        placeholder="Password"
                        className="w-36"
                        value={unlockPassword}
                        onChange={(e) => setUnlockPassword(e.target.value)}
                      />
                      <Button
                        size="sm"
                        variant="secondary"
                        leadingIcon={<Unlock size={13} />}
                        disabled={busy}
                        onClick={() => void handleDecrypt()}
                      >
                        Unlock
                      </Button>
                    </div>
                  }
                />
              </div>
            </Panel>
          </Tabs.Content>

          <Tabs.Content value="sanitize">
            <Panel className="space-y-3 p-4" scrollable={false}>
              <Panel.Header
                title="Sanitize Document"
                subtitle="Inspect & permanently strip hidden non-visible elements"
                actions={
                  <Button
                    size="sm"
                    variant="primary"
                    leadingIcon={<ShieldAlert size={14} />}
                    disabled={busy}
                    onClick={() => void handleSanitize()}
                  >
                    Sanitize & Save As
                  </Button>
                }
              />
              <PropertyRow
                label="Remove Metadata & XMP"
                control={
                  <Switch
                    size="sm"
                    checked={removeMetadata}
                    aria-label="Remove Metadata"
                    onCheckedChange={setRemoveMetadata}
                  />
                }
              />
              <PropertyRow
                label="Remove Embedded JavaScript"
                control={
                  <Switch
                    size="sm"
                    checked={removeJavaScript}
                    aria-label="Remove JavaScript"
                    onCheckedChange={setRemoveJavaScript}
                  />
                }
              />
              <PropertyRow
                label="Remove Embedded Attachments"
                control={
                  <Switch
                    size="sm"
                    checked={removeEmbeddedFiles}
                    aria-label="Remove Embedded Files"
                    onCheckedChange={setRemoveEmbeddedFiles}
                  />
                }
              />
              <PropertyRow
                label="Remove Hidden Layers (OCGs)"
                control={
                  <Switch
                    size="sm"
                    checked={removeHiddenLayers}
                    aria-label="Remove Hidden Layers"
                    onCheckedChange={setRemoveHiddenLayers}
                  />
                }
              />
            </Panel>
          </Tabs.Content>

          <Tabs.Content value="bates">
            <Panel className="space-y-3 p-4" scrollable={false}>
              <Panel.Header
                title="Bates Numbering"
                subtitle="Sequential legal exhibit & discovery stamp across pages"
                actions={
                  <Button
                    size="sm"
                    variant="primary"
                    leadingIcon={<Hash size={14} />}
                    disabled={busy}
                    onClick={() => void handleBates()}
                  >
                    Apply Bates & Save As
                  </Button>
                }
              />
              <PropertyRow
                label="Prefix"
                control={
                  <Input
                    size="sm"
                    className="w-40"
                    aria-label="Bates prefix"
                    value={batesPrefix}
                    onChange={(e) => setBatesPrefix(e.target.value)}
                  />
                }
              />
              <PropertyRow
                label="Start Number"
                control={
                  <Input
                    size="sm"
                    type="number"
                    min={0}
                    className="w-28"
                    aria-label="Bates start number"
                    value={batesStart}
                    onChange={(e) => setBatesStart(e.target.value)}
                  />
                }
              />
              <PropertyRow
                label="Zero-Pad Digits"
                control={
                  <Input
                    size="sm"
                    type="number"
                    min={3}
                    max={10}
                    className="w-28"
                    aria-label="Bates digits"
                    value={batesDigits}
                    onChange={(e) => setBatesDigits(e.target.value)}
                  />
                }
              />
              <PropertyRow
                label="Corner Position"
                control={
                  <Select
                    value={batesPosition}
                    onValueChange={(v) =>
                      setBatesPosition(
                        v as 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right',
                      )
                    }
                  >
                    <Select.Trigger size="sm" className="w-40" aria-label="Bates position">
                      <Select.Value />
                    </Select.Trigger>
                    <Select.Content>
                      <Select.Item value="bottom-right">Bottom Right</Select.Item>
                      <Select.Item value="bottom-left">Bottom Left</Select.Item>
                      <Select.Item value="top-right">Top Right</Select.Item>
                      <Select.Item value="top-left">Top Left</Select.Item>
                    </Select.Content>
                  </Select>
                }
              />
              <PropertyRow
                label="Page Range"
                control={
                  <Input
                    size="sm"
                    className="w-40"
                    placeholder="All pages (e.g. 1-5)"
                    aria-label="Bates page range"
                    value={batesRange}
                    onChange={(e) => setBatesRange(e.target.value)}
                  />
                }
              />
            </Panel>
          </Tabs.Content>
        </Tabs>

        {statusMessage ? (
          <div>
            <Badge variant="accent">{statusMessage}</Badge>
          </div>
        ) : null}
      </div>
    </ToolWorkspace>
  );
}
