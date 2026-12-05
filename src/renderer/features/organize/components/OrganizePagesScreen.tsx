import {
  ArrowLeft,
  ArrowRight,
  Check,
  FileOutput,
  RotateCw,
  Scissors,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { IDocumentTab } from '@shared/domain';
import { Badge, Button, IconButton, Input, ToolWorkspace } from '@renderer/design-system';

export interface IOrganizePagesScreenProps {
  readonly activeTab: IDocumentTab | null;
  readonly isRealPdf: boolean;
  readonly onReloadFilePath?: (filePath: string) => Promise<void>;
  readonly onBack: () => void;
}

interface IOrganizedPage {
  readonly id: string;
  readonly pageNumber: number;
  readonly label: string;
  readonly rotation: number;
  readonly selected: boolean;
}

export function OrganizePagesScreen({
  activeTab,
  isRealPdf,
  onReloadFilePath,
  onBack,
}: IOrganizePagesScreenProps): JSX.Element {
  const [pages, setPages] = useState<readonly IOrganizedPage[]>([]);
  const [splitChunk, setSplitChunk] = useState('1');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    if (activeTab && activeTab.pages.length > 0) {
      setPages(
        activeTab.pages.map((p, idx) => ({
          id: `${activeTab.id}-p-${p.pageNumber}`,
          pageNumber: p.pageNumber,
          label: `Page ${p.pageNumber}`,
          rotation: p.rotation,
          selected: idx === 0,
        })),
      );
      return;
    }
    setPages(
      Array.from({ length: 6 }, (_, idx) => ({
        id: `sample-p-${idx + 1}`,
        pageNumber: idx + 1,
        label: `Page ${idx + 1}`,
        rotation: 0,
        selected: idx === 0,
      })),
    );
  }, [activeTab]);

  const selectedPageNumbers = pages.filter((p) => p.selected).map((p) => p.pageNumber);

  const toggleSelect = (id: string): void => {
    setPages((prev) => prev.map((p) => (p.id === id ? { ...p, selected: !p.selected } : p)));
  };

  const rotatePage = async (page: IOrganizedPage): Promise<void> => {
    setPages((prev) =>
      prev.map((p) => (p.id === page.id ? { ...p, rotation: (p.rotation + 90) % 360 } : p)),
    );
    const bridge = window.pdfStudio?.editing;
    if (isRealPdf && activeTab && bridge) {
      const res = await bridge.organizePages({
        documentId: activeTab.id,
        filePath: activeTab.filePath,
        operation: 'rotate',
        pageNumbers: [page.pageNumber],
        rotationDegrees: 90,
      });
      if (res.ok) {
        setStatusMessage(`Rotated Page ${page.pageNumber} and saved.`);
        await onReloadFilePath?.(activeTab.filePath);
      } else {
        setStatusMessage(res.error.message);
      }
    }
  };

  const movePage = async (index: number, delta: -1 | 1): Promise<void> => {
    const target = index + delta;
    if (target < 0 || target >= pages.length) return;
    const copy = [...pages];
    const [item] = copy.splice(index, 1);
    if (!item) return;
    copy.splice(target, 0, item);
    setPages(copy);

    const bridge = window.pdfStudio?.editing;
    if (isRealPdf && activeTab && bridge) {
      const res = await bridge.organizePages({
        documentId: activeTab.id,
        filePath: activeTab.filePath,
        operation: 'reorder',
        pageNumbers: copy.map((p) => p.pageNumber),
      });
      if (res.ok) {
        setStatusMessage('Reordered pages and saved.');
        await onReloadFilePath?.(activeTab.filePath);
      } else {
        setStatusMessage(res.error.message);
      }
    }
  };

  const deletePage = async (page: IOrganizedPage): Promise<void> => {
    if (pages.length <= 1) return;
    setPages((prev) => prev.filter((item) => item.id !== page.id));

    const bridge = window.pdfStudio?.editing;
    if (isRealPdf && activeTab && bridge) {
      const res = await bridge.organizePages({
        documentId: activeTab.id,
        filePath: activeTab.filePath,
        operation: 'delete',
        pageNumbers: [page.pageNumber],
      });
      if (res.ok) {
        setStatusMessage(`Deleted Page ${page.pageNumber} and saved.`);
        await onReloadFilePath?.(activeTab.filePath);
      } else {
        setStatusMessage(res.error.message);
      }
    }
  };

  const handleExtract = async (): Promise<void> => {
    const bridge = window.pdfStudio?.editing;
    const targetPages = selectedPageNumbers.length > 0 ? selectedPageNumbers : [1];
    if (!isRealPdf || !activeTab || !bridge) {
      setStatusMessage(`Sample extract staged for pages: ${targetPages.join(', ')}`);
      return;
    }
    const out = await bridge.pickSavePdf(`Extracted_${activeTab.title}`);
    if (!out.ok || !out.value) return;
    const res = await bridge.extractPages({
      documentId: activeTab.id,
      filePath: activeTab.filePath,
      pageNumbers: targetPages,
      outputPath: out.value,
    });
    setStatusMessage(res.ok ? `Extracted pages to ${res.value}` : res.error.message);
  };

  const handleSplit = async (): Promise<void> => {
    const bridge = window.pdfStudio?.editing;
    const chunk = Math.max(1, Number.parseInt(splitChunk, 10) || 1);
    if (!isRealPdf || !activeTab || !bridge) {
      setStatusMessage(`Sample split staged (${chunk} page(s) per file).`);
      return;
    }
    const dir = await bridge.pickDirectory();
    if (!dir.ok || !dir.value) return;
    const res = await bridge.splitDocument({
      filePath: activeTab.filePath,
      outputDir: dir.value,
      pagesPerChunk: chunk,
    });
    setStatusMessage(
      res.ok ? `Split into ${res.value.length} PDF files.` : res.error.message,
    );
  };

  return (
    <ToolWorkspace
      title="Organize Pages"
      subtitle={
        activeTab
          ? `${activeTab.title} • Reorder, rotate, delete, extract, or split`
          : 'Reorder, rotate, extract, split, or delete pages'
      }
      onBack={onBack}
      actions={
        <div className="flex items-center gap-2">
          <Input
            size="sm"
            aria-label="Pages per split file"
            value={splitChunk}
            onChange={(e) => setSplitChunk(e.target.value)}
            className="w-14 text-center"
          />
          <Button
            variant="secondary"
            size="sm"
            leadingIcon={<Scissors size={14} />}
            onClick={() => void handleSplit()}
          >
            Split PDF
          </Button>
          <Button
            variant="primary"
            size="sm"
            leadingIcon={<FileOutput size={14} />}
            onClick={() => void handleExtract()}
          >
            Extract Selected ({selectedPageNumbers.length})
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        {statusMessage ? <Badge variant="accent">{statusMessage}</Badge> : null}

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {pages.map((page, index) => (
            <div
              key={page.id}
              className={`flex flex-col justify-between gap-3 rounded-panel border bg-surface p-3 ${
                page.selected ? 'border-accent' : 'border-default'
              }`}
            >
              <button
                type="button"
                onClick={() => toggleSelect(page.id)}
                className="relative flex h-36 items-center justify-center rounded-control border border-default bg-page text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
              >
                {page.selected ? (
                  <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-accent text-on-accent">
                    <Check size={12} />
                  </span>
                ) : null}
                <div
                  style={{ transform: `rotate(${page.rotation}deg)` }}
                  className="text-center transition-transform"
                >
                  <p className="text-sm font-semibold">{page.label}</p>
                  <p className="text-xs text-muted">{page.rotation}°</p>
                </div>
              </button>

              <div className="flex items-center justify-between">
                <Badge variant="neutral">#{index + 1}</Badge>
                <div className="flex items-center gap-1">
                  <IconButton
                    aria-label={`Move ${page.label} left`}
                    size="sm"
                    disabled={index === 0}
                    onClick={() => void movePage(index, -1)}
                  >
                    <ArrowLeft size={13} />
                  </IconButton>
                  <IconButton
                    aria-label={`Move ${page.label} right`}
                    size="sm"
                    disabled={index === pages.length - 1}
                    onClick={() => void movePage(index, 1)}
                  >
                    <ArrowRight size={13} />
                  </IconButton>
                  <IconButton
                    aria-label={`Rotate ${page.label}`}
                    size="sm"
                    onClick={() => void rotatePage(page)}
                  >
                    <RotateCw size={13} />
                  </IconButton>
                  <IconButton
                    aria-label={`Delete ${page.label}`}
                    size="sm"
                    disabled={pages.length <= 1}
                    onClick={() => void deletePage(page)}
                  >
                    <Trash2 size={13} />
                  </IconButton>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </ToolWorkspace>
  );
}
