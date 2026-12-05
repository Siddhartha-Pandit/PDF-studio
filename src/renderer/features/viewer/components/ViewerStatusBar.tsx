import { ChevronLeft, ChevronRight, Minus, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Button, IconButton, Input, Progress, StatusBar } from '@renderer/design-system';
import { useViewerStore } from '../store';

export function ViewerStatusBar(): JSX.Element {
  const { tabs, activeTabId, setCurrentPage, setZoomPercent, setZoomMode } = useViewerStore();
  const activeTab = tabs.find((tab) => tab.id === activeTabId) ?? null;

  const [pageInput, setPageInput] = useState('1');

  useEffect(() => {
    if (activeTab) {
      setPageInput(String(activeTab.currentPage));
    }
  }, [activeTab]);

  if (!activeTab) {
    return (
      <StatusBar
        left={<span>No document open</span>}
        right={<span>Ready</span>}
      />
    );
  }

  const progress = Math.round((activeTab.currentPage / Math.max(1, activeTab.pageCount)) * 100);

  const commitPage = (): void => {
    const parsed = Number.parseInt(pageInput, 10);
    if (!Number.isNaN(parsed)) {
      setCurrentPage(parsed);
    } else {
      setPageInput(String(activeTab.currentPage));
    }
  };

  return (
    <StatusBar
      left={
        <div className="flex items-center gap-1.5">
          <IconButton
            aria-label="Previous page"
            size="sm"
            disabled={activeTab.currentPage <= 1}
            onClick={() => setCurrentPage(activeTab.currentPage - 1)}
          >
            <ChevronLeft size={14} />
          </IconButton>
          <span className="text-secondary">Page</span>
          <Input
            aria-label="Current page number"
            size="sm"
            value={pageInput}
            onChange={(e) => setPageInput(e.target.value)}
            onBlur={commitPage}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                commitPage();
              }
            }}
            className="h-6 w-12 px-1.5 text-center text-xs"
          />
          <span className="text-muted">of {activeTab.pageCount}</span>
          <IconButton
            aria-label="Next page"
            size="sm"
            disabled={activeTab.currentPage >= activeTab.pageCount}
            onClick={() => setCurrentPage(activeTab.currentPage + 1)}
          >
            <ChevronRight size={14} />
          </IconButton>
        </div>
      }
      center={
        <div className="flex items-center gap-2">
          <span className="text-muted">Reading progress</span>
          <Progress value={progress} size="sm" className="w-28" label="Reading progress" />
          <span className="font-medium text-primary">{progress}%</span>
        </div>
      }
      right={
        <div className="flex items-center gap-1">
          <Button
            size="sm"
            variant={activeTab.zoomMode === 'fit-width' ? 'subtle' : 'ghost'}
            onClick={() => setZoomMode('fit-width')}
            className="h-6 px-2 text-xs"
          >
            Fit Width
          </Button>
          <Button
            size="sm"
            variant={activeTab.zoomMode === 'fit-page' ? 'subtle' : 'ghost'}
            onClick={() => setZoomMode('fit-page')}
            className="h-6 px-2 text-xs"
          >
            Fit Page
          </Button>
          <IconButton
            aria-label="Zoom out"
            size="sm"
            onClick={() => setZoomPercent(activeTab.zoomPercent - 10)}
          >
            <Minus size={13} />
          </IconButton>
          <span className="min-w-[40px] text-center font-medium text-primary">
            {activeTab.zoomPercent}%
          </span>
          <IconButton
            aria-label="Zoom in"
            size="sm"
            onClick={() => setZoomPercent(activeTab.zoomPercent + 10)}
          >
            <Plus size={13} />
          </IconButton>
        </div>
      }
    />
  );
}
