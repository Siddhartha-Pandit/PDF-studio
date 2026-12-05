import { Lock } from 'lucide-react';
import { useState } from 'react';
import {
  Badge,
  Button,
  Input,
  Panel,
  PropertyRow,
  Select,
  Switch,
  ToolWorkspace,
} from '@renderer/design-system';

export interface IProtectScreenProps {
  readonly onBack: () => void;
}

export function ProtectScreen({ onBack }: IProtectScreenProps): JSX.Element {
  const [encryption, setEncryption] = useState('aes256');
  const [allowPrint, setAllowPrint] = useState(true);
  const [allowCopy, setAllowCopy] = useState(false);
  const [saved, setSaved] = useState(false);

  return (
    <ToolWorkspace
      title="Protect & Encrypt"
      subtitle="Passwords, AES-256 encryption, and permissions"
      onBack={onBack}
      actions={
        <Button
          size="sm"
          variant="primary"
          leadingIcon={<Lock size={14} />}
          onClick={() => setSaved(true)}
        >
          Apply Protection
        </Button>
      }
    >
      <Panel className="mx-auto max-w-xl p-4" scrollable={false}>
        <div className="space-y-3">
          <PropertyRow
            label="Encryption Level"
            control={
              <Select value={encryption} onValueChange={setEncryption}>
                <Select.Trigger aria-label="Encryption Level" size="sm" className="w-44">
                  <Select.Value />
                </Select.Trigger>
                <Select.Content>
                  <Select.Item value="aes256">AES-256 (PDF 2.0)</Select.Item>
                  <Select.Item value="aes128">AES-128</Select.Item>
                </Select.Content>
              </Select>
            }
          />
          <PropertyRow
            label="Document Open Password"
            control={<Input type="password" size="sm" placeholder="Optional" className="w-44" />}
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
          {saved ? <Badge variant="accent">Encryption policy staged</Badge> : null}
        </div>
      </Panel>
    </ToolWorkspace>
  );
}
