import {
  BookOpen,
  Columns2,
  FileText,
  FolderOpen,
  Lock,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { useEffect, useRef, useState, type DragEvent, type ReactNode } from 'react';
import type {
  AppMode,
  IBoundingBox,
  IDocumentTab,
  IPageMetrics,
  IPdfPageModel,
  ViewMode,
} from '@shared/domain';
import {
  Badge,
  Button,
  FileDropZone,
  Input,
  ScreenState,
  Select,
  Toolbar,
  type IScreenErrorInfo,
} from '@renderer/design-system';
import { cn, t, useResizeObserver } from '@renderer/lib';
import { useViewerStore } from '../store';
import { PdfPageView } from './PdfPageView';

export interface IViewerCanvasProps {
  readonly mode: AppMode;
  readonly splitView: boolean;
  readonly onToggleSplitView: () => void;
  readonly onOpenLibrary: () => void;
  readonly onOpenAllTools: () => void;
  readonly onMarkEdited?: () => void;
  readonly floatingToolbar?: ReactNode;
  readonly onCaptureTextSelection?: (
    text: string,
    pageNumber: number,
    screenRects: readonly IBoundingBox[],
    metrics: IPageMetrics,
    scale: number,
  ) => void;
  readonly renderPageOverlay?: (
    documentId: string,
    metrics: IPageMetrics,
    scale: number,
  ) => ReactNode;
}

const VIRTUAL_OVERSCAN = 2;

export function ViewerCanvas({
  mode,
  splitView,
  onToggleSplitView,
  onOpenLibrary,
  onOpenAllTools,
  onMarkEdited,
  floatingToolbar,
  onCaptureTextSelection,
  renderPageOverlay,
}: IViewerCanvasProps): JSX.Element {
  const {
    tabs,
    activeTabId,
    pdfjsSessionIds,
    viewStatus,
    errorKind,
    errorMessage,
    pendingEncryptedSource,
    selectedText,
    setViewMode,
    setCurrentPage,
    setViewStatus,
    setSelectedText,
    setDirty,
    openFromDialog,
    openDroppedFiles,
    submitPassword,
  } = useViewerStore();

  const [passwordInput, setPasswordInput] = useState('');
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const containerSize = useResizeObserver(scrollContainerRef);

  const activeTab = tabs.find((tab) => tab.id === activeTabId) ?? null;

  const computeEffectiveScale = (doc: IDocumentTab): number => {
    const firstPage = doc.pages[0];
    const pageWidth = firstPage?.widthPt ?? 612;
    const pageHeight = firstPage?.heightPt ?? 792;
    if (doc.zoomMode === 'fit-width' && containerSize.width > 120) {
      const availWidth = splitView ? (containerSize.width - 96) / 2 : containerSize.width - 80;
      const divisor = doc.viewMode === 'two-page' || doc.viewMode === 'book' ? pageWidth * 2 + 24 : pageWidth;
      return Math.max(0.4, Math.min(2.5, availWidth / divisor));
    }
    if (doc.zoomMode === 'fit-page' && containerSize.height > 120) {
      return Math.max(0.4, Math.min(2.5, (containerSize.height - 64) / pageHeight));
    }
    return doc.zoomPercent / 100;
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>): void => {
    if (event.dataTransfer.types.includes('Files')) {
      event.preventDefault();
      setIsDraggingFile(true);
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>): void => {
    if (event.dataTransfer.files.length > 0) {
      event.preventDefault();
      setIsDraggingFile(false);
      void openDroppedFiles(Array.from(event.dataTransfer.files));
    }
  };

  const errorInfo: IScreenErrorInfo =
    errorKind === 'password'
      ? {
          title: t('error.password.title'),
          message: errorMessage ?? t('error.password.message'),
          code: 'ERR_PDF_ENCRYPTED',
          actions: (
            <div className="flex w-full max-w-xs items-center gap-2">
              <Input
                type="password"
                size="sm"
                aria-label="Document password"
                placeholder="Enter password..."
                value={passwordInput}
                onChange={(e) => setPasswordInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    const next = passwordInput;
                    setPasswordInput('');
                    if (pendingEncryptedSource) {
                      void submitPassword(next);
                    } else {
                      setViewStatus('ready');
                    }
                  }
                }}
              />
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  const next = passwordInput;
                  setPasswordInput('');
                  if (pendingEncryptedSource) {
                    void submitPassword(next);
                  } else {
                    setViewStatus('ready');
                  }
                }}
              >
                Unlock
              </Button>
            </div>
          ),
        }
      : {
          title: t('error.corrupt.title'),
          message: errorMessage ?? t('error.corrupt.message'),
          code: 'ERR_PDF_CORRUPT_XREF',
          onRetry: () => setViewStatus('ready'),
        };

  const resolvedStatus = !activeTab && viewStatus === 'ready' ? 'empty' : viewStatus;

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={() => setIsDraggingFile(false)}
      onDrop={handleDrop}
      className={cn(
        'relative flex min-w-0 flex-1 flex-col bg-canvas',
        mode === 'edit' ? 'border-t-2 border-accent' : 'border-t-2 border-transparent',
        isDraggingFile ? 'ring-2 ring-inset ring-focus' : '',
      )}
    >
      <Toolbar label="Canvas controls" className="justify-between bg-panel">
        <Toolbar.Group label="View modes">
          <Button
            size="sm"
            variant="secondary"
            leadingIcon={<FolderOpen size={14} />}
            onClick={() => void openFromDialog()}
          >
            Open PDF
          </Button>
          {activeTab ? (
            <Select
              value={activeTab.viewMode}
              onValueChange={(value) => setViewMode(value as ViewMode)}
            >
              <Select.Trigger aria-label="View mode" size="sm" className="w-36">
                <Select.Value />
              </Select.Trigger>
              <Select.Content>
                <Select.Item value="single">Single Page</Select.Item>
                <Select.Item value="continuous">Continuous</Select.Item>
                <Select.Item value="two-page">Two-Page</Select.Item>
                <Select.Item value="book">Book View</Select.Item>
              </Select.Content>
            </Select>
          ) : null}

          <Button
            size="sm"
            variant={splitView ? 'subtle' : 'secondary'}
            onClick={onToggleSplitView}
            leadingIcon={<Columns2 size={14} />}
          >
            Split View
          </Button>
          {mode === 'read' ? (
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                setSelectedText(
                  'PDF Studio separates Read mode and Edit mode at the domain core',
                  activeTab?.currentPage ?? 1,
                )
              }
              leadingIcon={<Sparkles size={14} />}
            >
              Select Sample Text
            </Button>
          ) : (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => (onMarkEdited ? onMarkEdited() : setDirty(true))}
            >
              Mark Edited
            </Button>
          )}
        </Toolbar.Group>

        <Toolbar.Group label="Preview states">
          <Select
            value={viewStatus === 'error' ? `error-${errorKind}` : resolvedStatus}
            onValueChange={(value) => {
              if (value === 'error-corrupt') {
                setViewStatus('error', 'corrupt');
              } else if (value === 'error-password') {
                setViewStatus('error', 'password');
              } else {
                setViewStatus(value as 'ready' | 'empty' | 'loading');
              }
            }}
          >
            <Select.Trigger aria-label="Canvas state preview" size="sm" className="w-40">
              <Select.Value />
            </Select.Trigger>
            <Select.Content>
              <Select.Item value="ready">State: Ready</Select.Item>
              <Select.Item value="loading">State: Loading</Select.Item>
              <Select.Item value="empty">State: Empty</Select.Item>
              <Select.Item value="error-corrupt">Error: Corrupt PDF</Select.Item>
              <Select.Item value="error-password">Error: Wrong Password</Select.Item>
            </Select.Content>
          </Select>
        </Toolbar.Group>
      </Toolbar>

      {selectedText && mode === 'read' ? (
        <div className="pointer-events-auto sticky top-2 z-20 mx-auto mt-2">
          {floatingToolbar}
        </div>
      ) : null}

      <ScreenState
        status={resolvedStatus}
        loadingVariant="pages"
        empty={{
          icon: <FileText size={22} />,
          title: t('empty.document.title'),
          description: t('empty.document.description'),
          action: (
            <div className="w-full space-y-3">
              <FileDropZone
                multiple
                onFilesSelected={(files) => void openDroppedFiles(files)}
              />
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => void openFromDialog()}
                  leadingIcon={<FolderOpen size={14} />}
                >
                  Open PDF...
                </Button>
                <Button variant="secondary" size="sm" onClick={onOpenLibrary}>
                  {t('app.library')}
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={onOpenAllTools}
                  leadingIcon={<Wrench size={14} />}
                >
                  {t('app.allTools')}
                </Button>
              </div>
            </div>
          ),
        }}
        error={errorInfo}
      >
        {activeTab ? (
          <div
            ref={scrollContainerRef}
            className={cn('flex flex-1 overflow-auto p-6', splitView ? 'gap-6' : '')}
          >
            <PagePane
              doc={activeTab}
              isPdfjsBacked={Boolean(pdfjsSessionIds[activeTab.id])}
              scale={computeEffectiveScale(activeTab)}
              mode={mode}
              onSelectPage={setCurrentPage}
              onTextSelected={(text, pageNum, screenRects, metrics, usedScale) => {
                if (onCaptureTextSelection) {
                  onCaptureTextSelection(text, pageNum, screenRects, metrics, usedScale);
                } else {
                  setSelectedText(text, pageNum);
                }
              }}
              renderPageOverlay={renderPageOverlay}
            />
            {splitView ? (
              <PagePane
                doc={tabs[1] ?? activeTab}
                isPdfjsBacked={Boolean(pdfjsSessionIds[(tabs[1] ?? activeTab).id])}
                scale={computeEffectiveScale(tabs[1] ?? activeTab)}
                mode={mode}
                onSelectPage={setCurrentPage}
                onTextSelected={(text, pageNum, screenRects, metrics, usedScale) => {
                  if (onCaptureTextSelection) {
                    onCaptureTextSelection(text, pageNum, screenRects, metrics, usedScale);
                  } else {
                    setSelectedText(text, pageNum);
                  }
                }}
                renderPageOverlay={renderPageOverlay}
              />
            ) : null}
          </div>
        ) : null}
      </ScreenState>
    </div>
  );
}

interface IPagePaneProps {
  readonly doc: IDocumentTab;
  readonly isPdfjsBacked: boolean;
  readonly scale: number;
  readonly mode: AppMode;
  readonly onSelectPage: (pageNumber: number) => void;
  readonly onTextSelected: (
    text: string,
    pageNumber: number,
    screenRects: readonly IBoundingBox[],
    metrics: IPageMetrics,
    scale: number,
  ) => void;
  readonly renderPageOverlay?: (
    documentId: string,
    metrics: IPageMetrics,
    scale: number,
  ) => ReactNode;
}

function PagePane({
  doc,
  isPdfjsBacked,
  scale,
  mode,
  onSelectPage,
  onTextSelected,
  renderPageOverlay,
}: IPagePaneProps): JSX.Element {
  const paneRef = useRef<HTMLDivElement | null>(null);
  const [visibleRange, setVisibleRange] = useState<{ min: number; max: number }>({
    min: 1,
    max: 1 + VIRTUAL_OVERSCAN,
  });

  useEffect(() => {
    setVisibleRange({
      min: Math.max(1, doc.currentPage - VIRTUAL_OVERSCAN),
      max: Math.min(doc.pageCount, doc.currentPage + VIRTUAL_OVERSCAN),
    });
  }, [doc.id, doc.currentPage, doc.pageCount]);

  useEffect(() => {
    const root = paneRef.current;
    if (!root || typeof IntersectionObserver === 'undefined') return;

    const visiblePages = new Set<number>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const rawNum = entry.target.getAttribute('data-page-number');
          const num = rawNum ? Number.parseInt(rawNum, 10) : Number.NaN;
          if (Number.isNaN(num)) continue;
          if (entry.isIntersecting) {
            visiblePages.add(num);
          } else {
            visiblePages.delete(num);
          }
        }
        if (visiblePages.size > 0) {
          const minVisible = Math.min(...visiblePages);
          const maxVisible = Math.max(...visiblePages);
          setVisibleRange({
            min: Math.max(1, minVisible - VIRTUAL_OVERSCAN),
            max: Math.min(doc.pageCount, maxVisible + VIRTUAL_OVERSCAN),
          });
        }
      },
      { rootMargin: '240px 0px' },
    );

    const targets = root.querySelectorAll('[data-page-number]');
    targets.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [doc.id, doc.pageCount, doc.viewMode]);

  const pagesToRender: readonly IPdfPageModel[] =
    doc.viewMode === 'single'
      ? doc.pages.filter((page) => page.pageNumber === doc.currentPage)
      : doc.pages;

  const isTwoUp = doc.viewMode === 'two-page' || doc.viewMode === 'book';

  return (
    <div
      ref={paneRef}
      className={cn(
        'mx-auto flex flex-1 flex-col items-center gap-6',
        isTwoUp ? 'grid max-w-6xl grid-cols-1 items-start justify-items-center gap-6 md:grid-cols-2' : '',
      )}
    >
      {pagesToRender.map((page) => {
        const isVisibleInWindow =
          page.pageNumber >= visibleRange.min && page.pageNumber <= visibleRange.max;

        if (isPdfjsBacked) {
          return (
            <PdfPageView
              key={`${doc.id}-${page.pageNumber}`}
              sessionId={doc.id}
              pageNumber={page.pageNumber}
              widthPt={page.widthPt}
              heightPt={page.heightPt}
              rotation={page.rotation}
              scale={scale}
              isActivePage={page.pageNumber === doc.currentPage}
              isVisibleInWindow={isVisibleInWindow}
              onSelectPage={onSelectPage}
              onTextSelected={onTextSelected}
              renderOverlay={
                renderPageOverlay
                  ? (metrics, pageScale) => renderPageOverlay(doc.id, metrics, pageScale)
                  : undefined
              }
            />
          );
        }

        const mockMetrics: IPageMetrics = {
          pageNumber: page.pageNumber,
          widthPt: page.widthPt,
          heightPt: page.heightPt,
          rotation: page.rotation,
        };

        return (
          <article
            key={`${doc.id}-${page.pageNumber}`}
            data-page-number={page.pageNumber}
            onClick={() => onSelectPage(page.pageNumber)}
            onMouseUp={(event) => {
              const selection = window.getSelection();
              const text = selection?.toString().trim() ?? '';
              if (text.length > 0 && selection && selection.rangeCount > 0) {
                const box = event.currentTarget.getBoundingClientRect();
                const rects = Array.from(selection.getRangeAt(0).getClientRects())
                  .filter((r) => r.width >= 1 && r.height >= 1)
                  .map((r) => ({
                    x: r.left - box.left,
                    y: r.top - box.top,
                    width: r.width,
                    height: r.height,
                  }));
                onTextSelected(text, page.pageNumber, rects, mockMetrics, doc.zoomPercent / 100);
              }
            }}
            style={{
              transform: `scale(${doc.zoomPercent / 100})`,
              transformOrigin: 'top center',
            }}
            className={cn(
              'relative w-full max-w-2xl rounded-control border bg-page p-8 shadow-elevated transition-shadow',
              page.pageNumber === doc.currentPage ? 'border-accent' : 'border-default',
            )}
          >
            {renderPageOverlay ? renderPageOverlay(doc.id, mockMetrics, doc.zoomPercent / 100) : null}
            <div className="mb-4 flex items-center justify-between border-b border-default pb-2 text-xs text-muted">
              <span className="inline-flex items-center gap-1.5 font-medium">
                <BookOpen size={13} aria-hidden="true" />
                {doc.title}
              </span>
              <span className="inline-flex items-center gap-1.5">
                {mode === 'read' ? <Lock size={12} aria-hidden="true" /> : null}
                <Badge variant={mode === 'edit' ? 'accent' : 'neutral'}>
                  Page {page.pageNumber} of {doc.pageCount}
                </Badge>
              </span>
            </div>

            <div data-theme="light" className="space-y-4 bg-page text-primary select-text">
              <h3 className="text-lg font-semibold text-primary">{page.title}</h3>
              {page.paragraphs.map((para, idx) => (
                <p key={idx} className="text-base leading-relaxed text-secondary">
                  {para}
                </p>
              ))}
            </div>
          </article>
        );
      })}
    </div>
  );
}
