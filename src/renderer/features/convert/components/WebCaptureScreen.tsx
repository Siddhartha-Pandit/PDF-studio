import { Globe } from 'lucide-react';
import { useState } from 'react';
import {
  Badge,
  Button,
  Input,
  Panel,
  PropertyRow,
  Switch,
  ToolWorkspace,
} from '@renderer/design-system';

export interface IWebCaptureScreenProps {
  readonly onBack: () => void;
}

export function WebCaptureScreen({ onBack }: IWebCaptureScreenProps): JSX.Element {
  const [url, setUrl] = useState('https://example.com/documentation');
  const [captureLinks, setCaptureLinks] = useState(true);
  const [captured, setCaptured] = useState(false);

  return (
    <ToolWorkspace
      title="Web Capture"
      subtitle="Convert live web pages and HTML into PDF"
      onBack={onBack}
      actions={
        <Button
          size="sm"
          variant="primary"
          leadingIcon={<Globe size={14} />}
          onClick={() => setCaptured(true)}
        >
          Create PDF
        </Button>
      }
    >
      <Panel className="mx-auto max-w-xl space-y-3 p-4" scrollable={false}>
        <Input
          aria-label="Target URL"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://..."
        />
        <PropertyRow
          label="Include Hyperlinks & Bookmarks"
          control={
            <Switch
              size="sm"
              checked={captureLinks}
              aria-label="Include Hyperlinks"
              onCheckedChange={setCaptureLinks}
            />
          }
        />
        {captured ? <Badge variant="accent">Snapshot ready: documentation.pdf (mock)</Badge> : null}
      </Panel>
    </ToolWorkspace>
  );
}
