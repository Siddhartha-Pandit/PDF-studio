import { FolderArchive } from 'lucide-react';
import { useState } from 'react';
import { Badge, Button, FileDropZone, ListItem, ToolWorkspace } from '@renderer/design-system';

export interface IPortfolioScreenProps {
  readonly onBack: () => void;
}

export function PortfolioScreen({ onBack }: IPortfolioScreenProps): JSX.Element {
  const [assets, setAssets] = useState([
    { id: 'a1', name: 'Executive_Summary.pdf', kind: 'PDF' },
    { id: 'a2', name: 'Budget_2026.xlsx', kind: 'Spreadsheet' },
    { id: 'a3', name: 'Product_Deck.pptx', kind: 'Presentation' },
  ]);
  const [bundled, setBundled] = useState(false);

  return (
    <ToolWorkspace
      title="PDF Portfolio"
      subtitle="Package multiple files into a single structured PDF container"
      onBack={onBack}
      actions={
        <Button
          size="sm"
          variant="primary"
          leadingIcon={<FolderArchive size={14} />}
          onClick={() => setBundled(true)}
        >
          Build Portfolio
        </Button>
      }
    >
      <div className="mx-auto max-w-2xl space-y-4">
        <FileDropZone
          multiple
          accept="*"
          title="Drop PDFs, spreadsheets, images, or archives"
          onFilesSelected={(files) =>
            setAssets((prev) => [
              ...prev,
              ...files.map((f, idx) => ({
                id: `pf-${Date.now()}-${idx}`,
                name: f.name,
                kind: 'Asset',
              })),
            ])
          }
        />
        <div className="space-y-1.5">
          {assets.map((asset) => (
            <ListItem
              key={asset.id}
              title={asset.name}
              trailing={<Badge variant="neutral">{asset.kind}</Badge>}
            />
          ))}
        </div>
        {bundled ? <Badge variant="accent">Portfolio created with {assets.length} files</Badge> : null}
      </div>
    </ToolWorkspace>
  );
}
