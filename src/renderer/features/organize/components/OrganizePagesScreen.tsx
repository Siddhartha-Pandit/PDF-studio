import { ArrowLeft, ArrowRight, FileOutput, RotateCw, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Badge, Button, IconButton, ToolWorkspace } from '@renderer/design-system';

export interface IOrganizePagesScreenProps {
  readonly onBack: () => void;
}

interface IOrganizedPage {
  readonly id: string;
  readonly label: string;
  readonly rotation: number;
  readonly selected: boolean;
}

export function OrganizePagesScreen({ onBack }: IOrganizePagesScreenProps): JSX.Element {
  const [pages, setPages] = useState<readonly IOrganizedPage[]>(
    Array.from({ length: 6 }, (_, idx) => ({
      id: `p-${idx + 1}`,
      label: `Page ${idx + 1}`,
      rotation: 0,
      selected: idx === 0,
    })),
  );

  const rotatePage = (id: string): void => {
    setPages((prev) =>
      prev.map((p) => (p.id === id ? { ...p, rotation: (p.rotation + 90) % 360 } : p)),
    );
  };

  const movePage = (index: number, delta: -1 | 1): void => {
    const target = index + delta;
    if (target < 0 || target >= pages.length) return;
    const copy = [...pages];
    const [item] = copy.splice(index, 1);
    if (!item) return;
    copy.splice(target, 0, item);
    setPages(copy);
  };

  return (
    <ToolWorkspace
      title="Organize Pages"
      subtitle="Reorder, rotate, extract, split, or delete pages"
      onBack={onBack}
      actions={
        <Button variant="primary" size="sm" leadingIcon={<FileOutput size={14} />}>
          Extract Selected
        </Button>
      }
    >
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {pages.map((page, index) => (
          <div
            key={page.id}
            className="flex flex-col justify-between gap-3 rounded-panel border border-default bg-surface p-3"
          >
            <div className="flex h-36 items-center justify-center rounded-control border border-default bg-page text-primary">
              <div
                style={{ transform: `rotate(${page.rotation}deg)` }}
                className="text-center transition-transform"
              >
                <p className="text-sm font-semibold">{page.label}</p>
                <p className="text-xs text-muted">{page.rotation}°</p>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <Badge variant="neutral">#{index + 1}</Badge>
              <div className="flex items-center gap-1">
                <IconButton
                  aria-label={`Move ${page.label} left`}
                  size="sm"
                  disabled={index === 0}
                  onClick={() => movePage(index, -1)}
                >
                  <ArrowLeft size={13} />
                </IconButton>
                <IconButton
                  aria-label={`Move ${page.label} right`}
                  size="sm"
                  disabled={index === pages.length - 1}
                  onClick={() => movePage(index, 1)}
                >
                  <ArrowRight size={13} />
                </IconButton>
                <IconButton
                  aria-label={`Rotate ${page.label}`}
                  size="sm"
                  onClick={() => rotatePage(page.id)}
                >
                  <RotateCw size={13} />
                </IconButton>
                <IconButton
                  aria-label={`Delete ${page.label}`}
                  size="sm"
                  onClick={() => setPages((prev) => prev.filter((item) => item.id !== page.id))}
                >
                  <Trash2 size={13} />
                </IconButton>
              </div>
            </div>
          </div>
        ))}
      </div>
    </ToolWorkspace>
  );
}
