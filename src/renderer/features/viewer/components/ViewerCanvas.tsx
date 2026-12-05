import {
  BookOpen,
  Columns2,
  FileText,
  FolderOpen,
  Lock,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import type { AppMode, IDocumentTab, IPdfPageModel, ViewMode } from '@shared/domain';
import {
  Badge,
  Button,
  Input,
  ScreenState,
  Select,
  Toolbar,
  type IScreenErrorInfo,
} from '@renderer/design-system';
import { cn, t } from '@renderer/lib';
import { useViewerStore } from '../store';

export interface IViewerCanvasProps {
  readonly mode: AppMode;
  readonly splitView: boolean;
  readonly onToggleSplitView: () => void;
  readonly onOpenLibrary: () => void;
  readonly onOpenAllTools: () => void;
  readonly floatingToolbar?: ReactNode;
}

export function ViewerCanvas({
  mode,
  splitView,
  onToggleSplitView,
  onOpenLibrary,
  onOpenAllTools,
  floatingToolbar,
}: IViewerCanvasProps): JSX.Element {
  const {
    tabs,
    activeTabId,
    viewStatus,
    errorKind,
    selectedText,
    setViewMode,
    setCurrentPage,
    setViewStatus,
    setSelectedText,
    setDirty,
  } = useViewerStore();

  const [passwordInput, setPasswordInput] = useState('');
  const activeTab = tabs.find((tab) => tab.id === activeTabId) ?? null;

  const handleMouseUp = (pageNumber: number) => (): void => {
    const selection = window.getSelection()?.toString().trim() ?? '';
    if (selection.length > 0) {
      setSelectedText(selection, pageNumber);
    }
  };

  const errorInfo: IScreenErrorInfo =
    errorKind === 'password'
      ? {
          title: t('error.password.title'),
          message: t('error.password.message'),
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
              />
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setPasswordInput('');
                  setViewStatus('ready');
                }}
              >
                Unlock
              </Button>
            </div>
          ),
        }
      : {
          title: t('error.corrupt.title'),
          message: t('error.corrupt.message'),
          code: 'ERR_PDF_CORRUPT_XREF',
          onRetry: () => setViewStatus('ready'),
        };

  const resolvedStatus = !activeTab && viewStatus === 'ready' ? 'empty' : viewStatus;

  return (
    <div
      className={cn(
        'relative flex min-w-0 flex-1 flex-col bg-canvas',
        mode === 'edit' ? 'border-t-2 border-accent' : 'border-t-2 border-transparent',
      )}
    >
      <Toolbar label="Canvas controls" className="justify-between bg-panel">
        <Toolbar.Group label="View modes">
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
              onClick={() => setDirty(true)}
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
            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button
                variant="primary"
                size="sm"
                onClick={onOpenLibrary}
                leadingIcon={<FolderOpen size={14} />}
              >
                {t('app.library')}
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={onOpenAllTools}
                leadingIcon={<Wrench size={14} />}
              >
                {t('app.allTools')}
              </Button>
            </div>
          ),
        }}
        error={errorInfo}
      >
        {activeTab ? (
          <div className={cn('flex flex-1 overflow-auto p-6', splitView ? 'gap-6' : '')}>
            <PagePane
              doc={activeTab}
              mode={mode}
              onSelectPage={setCurrentPage}
              onMouseUpPage={handleMouseUp}
            />
            {splitView ? (
              <PagePane
                doc={tabs[1] ?? activeTab}
                mode={mode}
                onSelectPage={setCurrentPage}
                onMouseUpPage={handleMouseUp}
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
  readonly mode: AppMode;
  readonly onSelectPage: (pageNumber: number) => void;
  readonly onMouseUpPage: (pageNumber: number) => () => void;
}

function PagePane({ doc, mode, onSelectPage, onMouseUpPage }: IPagePaneProps): JSX.Element {
  const pagesToRender: readonly IPdfPageModel[] =
    doc.viewMode === 'single'
      ? doc.pages.filter((page) => page.pageNumber === doc.currentPage)
      : doc.pages;

  const isTwoUp = doc.viewMode === 'two-page' || doc.viewMode === 'book';
  const scale = doc.zoomPercent / 100;

  return (
    <div
      className={cn(
        'mx-auto flex flex-1 flex-col items-center gap-6',
        isTwoUp ? 'grid max-w-5xl grid-cols-1 items-start gap-6 md:grid-cols-2' : 'max-w-2xl',
      )}
    >
      {pagesToRender.map((page) => (
        <article
          key={`${doc.id}-${page.pageNumber}`}
          onClick={() => onSelectPage(page.pageNumber)}
          onMouseUp={onMouseUpPage(page.pageNumber)}
          style={{
            transform: `scale(${scale})`,
            transformOrigin: 'top center',
          }}
          className={cn(
            'w-full rounded-control border bg-page p-8 shadow-elevated transition-shadow',
            page.pageNumber === doc.currentPage ? 'border-accent' : 'border-default',
          )}
        >
          {/* PDF pages stay white with dark readable ink even in dark UI theme */}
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

          <div
            data-theme="light"
            className="space-y-4 bg-page text-primary select-text"
          >
            <h3 className="text-lg font-semibold text-primary">{page.title}</h3>
            {page.paragraphs.map((para, idx) => (
              <p key={idx} className="text-base leading-relaxed text-secondary">
                {para}
              </p>
            ))}
          </div>
        </article>
      ))}
    </div>
  );
}
