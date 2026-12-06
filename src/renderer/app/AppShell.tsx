import {
  Bookmark,
  FileCheck,
  FileText,
  Highlighter,
  Layers,
  Menu as MenuIcon,
  Monitor,
  Moon,
  PanelLeft,
  PanelRight,
  Paperclip,
  Redo2,
  Save,
  Search,
  Share2,
  Sun,
  Undo2,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AnnotationType,
  AppMode,
  IAcroFormField,
  IAnnotationGeometry,
  IBoundingBox,
  IPageMetrics,
  LeftSidebarSection,
  RightPanelSection,
  ThemePreference,
} from '@shared/domain';
import {
  Button,
  ConfirmDialog,
  IconButton,
  Menu,
  Panel,
  Select,
  Sidebar,
  Tabs,
  Toast,
  Toolbar,
  Tooltip,
  type ISidebarRailItem,
} from '@renderer/design-system';
import { t, useCommandStack, useHotkey } from '@renderer/lib';
import { AiAssistantPanel, useAiStore } from '@renderer/features/ai';
import {
  AnnotationExportDialog,
  AnnotationsSidebarPanel,
  AnnotationToolbar,
  CommentsPanel,
  PdfAnnotationOverlay,
  pdfRectToScreenRect,
  SelectionFloatingToolbar,
  screenRectToPdfRect,
  useAnnotationStore,
} from '@renderer/features/annotations';
import { CommandPalette } from '@renderer/features/command-palette';
import {
  createContentEditCommand,
  EditToolbar,
  EditToolInspector,
  PdfEditOverlay,
  PropertiesPanel,
  useEditingStore,
} from '@renderer/features/editing';
import { PdfFormOverlay } from '@renderer/features/forms';
import { LookupPopover } from '@renderer/features/lookup';
import {
  DocumentTabs,
  pdfjsEngine,
  ReadAloudBar,
  useViewerStore,
  ViewerSidebarContent,
  ViewerStatusBar,
} from '@renderer/features/viewer';
import { useRendererServices, useTheme } from './providers';
import { registerAllTools } from './registerTools';
import { ScreenRouter } from './ScreenRouter';
import { useWorkspaceStore } from './workspaceStore';

const RAIL_ITEMS: readonly ISidebarRailItem[] = [
  { id: 'thumbnails', label: 'Thumbnails', icon: <FileText size={16} /> },
  { id: 'outline', label: 'Outline & Bookmarks', icon: <Bookmark size={16} /> },
  { id: 'annotations', label: 'Annotations', icon: <Highlighter size={16} /> },
  { id: 'attachments', label: 'Attachments', icon: <Paperclip size={16} /> },
  { id: 'layers', label: 'Layers', icon: <Layers size={16} /> },
  { id: 'search', label: 'Search', icon: <Search size={16} /> },
  { id: 'signatures', label: 'Signatures', icon: <FileCheck size={16} /> },
];

type PendingUnsavedAction =
  | { readonly type: 'exit-edit' }
  | { readonly type: 'close-tab'; readonly tabId: string }
  | null;

export function AppShell(): JSX.Element {
  const { modeController, commandStack, toolRegistry, shortcutRegistry } = useRendererServices();
  const stackState = useCommandStack(commandStack);
  const { preference, resolvedTheme, setTheme } = useTheme();
  const workspace = useWorkspaceStore();
  const viewer = useViewerStore();
  const annotationStore = useAnnotationStore();
  const editingStore = useEditingStore();
  const aiStore = useAiStore();

  const [mode, setMode] = useState<AppMode>(() => modeController.getMode());
  const [pendingUnsavedAction, setPendingUnsavedAction] = useState<PendingUnsavedAction>(null);
  const [lookupState, setLookupState] = useState<{
    open: boolean;
    term: string;
    tab: 'define' | 'translate';
  }>({ open: false, term: '', tab: 'define' });
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [acroFormFields, setAcroFormFields] = useState<readonly IAcroFormField[]>([]);
  const toolsRegisteredRef = useRef(false);

  const activeTab = viewer.tabs.find((tab) => tab.id === viewer.activeTabId) ?? null;

  // Populate single ToolRegistry once on mount.
  if (!toolsRegisteredRef.current) {
    toolsRegisteredRef.current = true;
    toolRegistry.clear();
    registerAllTools(toolRegistry, {
      openScreen: (screen) => workspace.setActiveScreen(screen),
      openPdfDialog: () => {
        workspace.setActiveScreen('viewer');
        void viewer.openFromDialog();
      },
      selectAnnotationTool: (toolId) => {
        annotationStore.setActiveTool(toolId as AnnotationType);
        workspace.setActiveScreen('viewer');
        setToastMessage(`Selected annotation tool: ${toolId}`);
      },
      selectEditTool: (toolId) => {
        const def = toolRegistry.getById(toolId);
        if (def) {
          const check = modeController.assertCanRunTool(def);
          if (!check.ok) {
            setToastMessage(check.error.message);
            return;
          }
        }
        editingStore.setActiveToolId(toolId);
        workspace.setActiveScreen('viewer');
        workspace.setRightPanelSection('properties');
        setToastMessage(`Active edit tool: ${def?.label ?? toolId}`);
      },
      toggleSplitView: () => workspace.toggleSplitView(),
      toggleFocusMode: () => workspace.toggleFocusMode(),
      openReadAloud: () => workspace.setReadAloudOpen(true),
      openAnnotationExport: () => workspace.setAnnotationExportOpen(true),
      openAiPanel: () => {
        workspace.setActiveScreen('viewer');
        workspace.setRightPanelSection('ai');
      },
    });
  }

  useEffect(() => modeController.subscribe(setMode), [modeController]);

  // Load real PDF annotations and AcroForm fields from disk whenever a PDF.js-backed tab opens/activates.
  useEffect(() => {
    if (activeTab && viewer.pdfjsSessionIds[activeTab.id]) {
      void annotationStore.loadDocumentAnnotations(activeTab.id, activeTab.filePath);
      if (window.pdfStudio?.forms && activeTab.filePath) {
        void window.pdfStudio.forms
          .list({ documentId: activeTab.id, filePath: activeTab.filePath })
          .then((res) => {
            setAcroFormFields(res.ok ? res.value : []);
          });
      }
    } else {
      setAcroFormFields([]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab?.id, activeTab?.filePath, workspace.activeScreen]);

  // Hydrate recents and handle OS "Open With" file paths on startup & runtime.
  useEffect(() => {
    void viewer.refreshRecents();
    const docBridge = window.pdfStudio?.document;
    if (!docBridge) {
      return;
    }

    void docBridge.consumePendingOpen().then((res) => {
      if (res.ok && res.value.length > 0) {
        workspace.setActiveScreen('viewer');
        for (const path of res.value) {
          void viewer.openFilePath(path);
        }
      }
    });

    return docBridge.onOpenedFromOs((filePath) => {
      workspace.setActiveScreen('viewer');
      void viewer.openFilePath(filePath);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleToggleMode = useCallback(() => {
    if (mode === 'read') {
      modeController.enterEditMode();
      workspace.setActiveScreen('viewer');
      return;
    }
    if (activeTab?.dirty) {
      setPendingUnsavedAction({ type: 'exit-edit' });
      workspace.setUnsavedDialogOpen(true);
      return;
    }
    void modeController.exitEditMode({ hasUnsavedChanges: false });
  }, [mode, modeController, activeTab, workspace]);

  const handleCloseTab = useCallback(
    (tabId: string) => {
      const targetTab = viewer.tabs.find((t) => t.id === tabId);
      if (targetTab?.dirty) {
        viewer.setActiveTab(tabId);
        setPendingUnsavedAction({ type: 'close-tab', tabId });
        workspace.setUnsavedDialogOpen(true);
        return;
      }
      viewer.closeTab(tabId);
    },
    [viewer, workspace],
  );

  const handleUndo = useCallback(async () => {
    const res = await commandStack.undo();
    if (!res.ok) {
      setToastMessage(res.error.message);
    }
  }, [commandStack]);

  const handleRedo = useCallback(async () => {
    const res = await commandStack.redo();
    if (!res.ok) {
      setToastMessage(res.error.message);
    }
  }, [commandStack]);

  const executeEditCommand = useCallback(
    (label: string, apply: () => void, revert: () => void, type = 'edit.content') => {
      const wasDirty = activeTab?.dirty ?? false;
      const cmd = createContentEditCommand({
        label,
        type,
        apply: () => {
          apply();
          viewer.setDirty(true);
        },
        revert: () => {
          revert();
          viewer.setDirty(wasDirty);
        },
      });
      void commandStack.execute(cmd).then((res) => {
        if (!res.ok) {
          setToastMessage(res.error.message);
        }
      });
    },
    [activeTab?.dirty, commandStack, viewer],
  );

  const executeAddAnnotation = useCallback(
    (item: Omit<IAnnotationGeometry, 'id' | 'createdAt'>) => {
      const cmd = annotationStore.createAddCommand(item);
      void commandStack.execute(cmd).then((res) => {
        if (res.ok && activeTab && viewer.pdfjsSessionIds[activeTab.id]) {
          viewer.setDirty(true);
        }
      });
    },
    [annotationStore, commandStack, activeTab, viewer],
  );

  const handleSavePdf = useCallback(async (): Promise<boolean> => {
    if (!activeTab) return false;
    const bridge = window.pdfStudio?.document;
    const docAnnots = annotationStore.annotations.filter((a) => a.documentId === activeTab.id);
    if (!bridge || !viewer.pdfjsSessionIds[activeTab.id]) {
      viewer.setDirty(false);
      setToastMessage('Sample annotations saved in session');
      return true;
    }
    const res = await bridge.saveAnnotations(activeTab.id, activeTab.filePath, docAnnots);
    if (res.ok) {
      viewer.setDirty(false);
      setToastMessage(`Saved PDF annotations to ${activeTab.title}`);
      return true;
    }
    setToastMessage(res.error.message);
    return false;
  }, [activeTab, annotationStore.annotations, viewer]);

  const handleSavePdfAs = useCallback(async (): Promise<boolean> => {
    if (!activeTab) return false;
    const bridge = window.pdfStudio?.document;
    if (!bridge || !viewer.pdfjsSessionIds[activeTab.id]) {
      viewer.setDirty(false);
      setToastMessage('Saved sample copy (mock)');
      return true;
    }
    const docAnnots = annotationStore.annotations.filter((a) => a.documentId === activeTab.id);
    const res = await bridge.saveAnnotationsAs(activeTab.id, activeTab.filePath, docAnnots);
    if (res.ok && res.value) {
      viewer.updateActiveTabFilePath(res.value);
      setToastMessage(`Saved copy to ${res.value}`);
      return true;
    }
    if (!res.ok) {
      setToastMessage(res.error.message);
    }
    return false;
  }, [activeTab, annotationStore.annotations, viewer]);

  useHotkey(shortcutRegistry.get('mode.toggleEdit').currentCombo, handleToggleMode);
  useHotkey(shortcutRegistry.get('file.save').currentCombo, () => {
    void handleSavePdf();
  });
  useHotkey(shortcutRegistry.get('file.saveAs').currentCombo, () => {
    void handleSavePdfAs();
  });
  useHotkey(shortcutRegistry.get('edit.undo').currentCombo, () => {
    void handleUndo();
  });
  useHotkey(shortcutRegistry.get('edit.redo').currentCombo, () => {
    void handleRedo();
  });
  useHotkey(shortcutRegistry.get('file.open').currentCombo, () => {
    workspace.setActiveScreen('viewer');
    void viewer.openFromDialog();
  });
  useHotkey(shortcutRegistry.get('view.zoomIn').currentCombo, () => {
    if (activeTab) {
      viewer.setZoomPercent(activeTab.zoomPercent + 10);
    }
  });
  useHotkey(shortcutRegistry.get('view.zoomOut').currentCombo, () => {
    if (activeTab) {
      viewer.setZoomPercent(activeTab.zoomPercent - 10);
    }
  });
  useHotkey(shortcutRegistry.get('view.zoomReset').currentCombo, () => {
    viewer.setZoomPercent(100);
  });
  useHotkey(shortcutRegistry.get('commandPalette.open').currentCombo, () =>
    workspace.setCommandPaletteOpen(true),
  );
  useHotkey(shortcutRegistry.get('view.search').currentCombo, () => {
    workspace.setActiveScreen('viewer');
    workspace.setLeftSidebarSection('search');
  });
  useHotkey(shortcutRegistry.get('view.toggleSidebar').currentCombo, () =>
    workspace.toggleLeftSidebar(),
  );
  useHotkey('F11', () => workspace.toggleFocusMode());

  const annotateTools = toolRegistry.getByCategory('annotate');
  const editTools = toolRegistry.getByCategory('edit');
  const activeEditLabel = editingStore.activeToolId
    ? (toolRegistry.getById(editingStore.activeToolId)?.label ?? null)
    : null;

  const isRealPdf = Boolean(activeTab && viewer.pdfjsSessionIds[activeTab.id]);

  const runRealPdfEdit = useCallback(
    async (label: string, action: () => Promise<{ ok: true } | { ok: false; error: { message: string } }>) => {
      if (!activeTab) return;
      const check = modeController.assertCanExecute({ mode: 'edit' });
      if (!check.ok) {
        setToastMessage(check.error.message);
        return;
      }
      editingStore.setBusy(true);
      const res = await action();
      editingStore.setBusy(false);
      if (res.ok) {
        await viewer.openFilePath(activeTab.filePath);
        editingStore.setSelectedTarget(null);
        setToastMessage(`${label} applied to ${activeTab.title}`);
      } else {
        setToastMessage(res.error.message);
      }
    },
    [activeTab, editingStore, modeController, viewer],
  );

  const floatingToolbar = viewer.selectedText ? (
    <SelectionFloatingToolbar
      selectedText={viewer.selectedText}
      activeColor={annotationStore.activeColor}
      onHighlight={(color) => {
        annotationStore.setActiveColor(color);
        if (activeTab) {
          const rects =
            viewer.selectedPdfRects.length > 0
              ? viewer.selectedPdfRects
              : [{ x: 72, y: 680, width: 260, height: 18 }];
          executeAddAnnotation({
            documentId: activeTab.id,
            pageNumber: viewer.selectedPage ?? activeTab.currentPage,
            type: 'highlight',
            color,
            quote: viewer.selectedText ?? '',
            comment: '',
            author: 'You',
            rects,
          });
        }
        viewer.setSelectedText(null);
        setToastMessage(`Highlighted (${color})`);
      }}
      onAnnotate={(type) => {
        if (activeTab) {
          const rects =
            viewer.selectedPdfRects.length > 0
              ? viewer.selectedPdfRects
              : [{ x: 72, y: 680, width: 260, height: 18 }];
          executeAddAnnotation({
            documentId: activeTab.id,
            pageNumber: viewer.selectedPage ?? activeTab.currentPage,
            type,
            color: annotationStore.activeColor,
            quote: viewer.selectedText ?? '',
            comment: type === 'note' ? 'New note' : '',
            author: 'You',
            rects,
          });
        }
        viewer.setSelectedText(null);
        setToastMessage(`Added ${type}`);
      }}
      onCopy={() => {
        void navigator.clipboard?.writeText(viewer.selectedText ?? '');
        viewer.setSelectedText(null);
        setToastMessage('Copied selection');
      }}
      onDefine={() =>
        setLookupState({ open: true, term: viewer.selectedText ?? '', tab: 'define' })
      }
      onTranslate={() =>
        setLookupState({ open: true, term: viewer.selectedText ?? '', tab: 'translate' })
      }
      onAskAi={() => {
        const quote = viewer.selectedText ?? '';
        workspace.setRightPanelSection('ai');
        viewer.setSelectedText(null);
        if (quote && activeTab) {
          void aiStore.askQuestion(`Explain this passage: "${quote}"`, activeTab.title, {
            task: 'qa',
            activeDoc: {
              documentId: activeTab.id,
              title: activeTab.title,
              ...(isRealPdf && activeTab.filePath ? { filePath: activeTab.filePath } : {}),
            },
          });
        }
      }}
      onDismiss={() => viewer.setSelectedText(null)}
    />
  ) : null;

  return (
    <Toast.Provider>
      <div className="flex h-full flex-col bg-app text-primary">
        {!workspace.focusMode ? (
          <>
            {/* Top Application Bar */}
            <Toolbar label="Application header" className="gap-2 bg-panel">
              <Toolbar.Group label="App navigation">
                <Menu>
                  <Menu.Trigger asChild>
                    <IconButton aria-label={t('app.menu')} size="sm">
                      <MenuIcon size={16} />
                    </IconButton>
                  </Menu.Trigger>
                  <Menu.Content align="start">
                    <Menu.Label>{t('app.name')}</Menu.Label>
                    <Menu.Item
                      onSelect={() => {
                        workspace.setActiveScreen('viewer');
                        void viewer.openFromDialog();
                      }}
                    >
                      Open PDF... <Menu.Shortcut>Ctrl+O</Menu.Shortcut>
                    </Menu.Item>
                    <Menu.Item onSelect={() => void handleSavePdf()}>
                      Save PDF <Menu.Shortcut>Ctrl+S</Menu.Shortcut>
                    </Menu.Item>
                    <Menu.Item onSelect={() => void handleSavePdfAs()}>
                      Save As... <Menu.Shortcut>Ctrl+Shift+S</Menu.Shortcut>
                    </Menu.Item>
                    <Menu.Item onSelect={() => workspace.setActiveScreen('library')}>
                      Library &amp; Recents
                    </Menu.Item>
                    {viewer.recents.length > 0 ? (
                      <>
                        <Menu.Separator />
                        <Menu.Label>Recent PDFs</Menu.Label>
                        {viewer.recents.slice(0, 5).map((recent) => (
                          <Menu.Item
                            key={recent.id}
                            onSelect={() => {
                              workspace.setActiveScreen('viewer');
                              void viewer.openFilePath(recent.filePath);
                            }}
                          >
                            {recent.title}
                          </Menu.Item>
                        ))}
                      </>
                    ) : null}
                    <Menu.Separator />
                    <Menu.Item onSelect={() => workspace.setActiveScreen('all-tools')}>
                      All Tools
                    </Menu.Item>
                    <Menu.Item onSelect={() => workspace.setCommandPaletteOpen(true)}>
                      Command Palette <Menu.Shortcut>Ctrl+K</Menu.Shortcut>
                    </Menu.Item>
                    <Menu.Separator />
                    <Menu.Item onSelect={() => workspace.toggleFocusMode()}>
                      Focus Mode <Menu.Shortcut>F11</Menu.Shortcut>
                    </Menu.Item>
                    <Menu.Item onSelect={() => workspace.setReadAloudOpen(true)}>
                      Read Aloud
                    </Menu.Item>
                    <Menu.Item onSelect={() => workspace.setActiveScreen('flashcards')}>
                      Flashcards
                    </Menu.Item>
                    <Menu.Item onSelect={() => workspace.setActiveScreen('versions')}>
                      Version History
                    </Menu.Item>
                    <Menu.Item onSelect={() => workspace.setActiveScreen('plugins')}>
                      Plugin Manager
                    </Menu.Item>
                    <Menu.Separator />
                    <Menu.Item onSelect={() => workspace.setActiveScreen('settings')}>
                      Settings
                    </Menu.Item>
                  </Menu.Content>
                </Menu>

                <IconButton
                  aria-label="Toggle left sidebar"
                  size="sm"
                  active={workspace.leftSidebarOpen}
                  onClick={workspace.toggleLeftSidebar}
                >
                  <PanelLeft size={16} />
                </IconButton>
              </Toolbar.Group>

              <DocumentTabs
                tabs={viewer.tabs}
                activeTabId={viewer.activeTabId}
                onSelectTab={(id) => {
                  viewer.setActiveTab(id);
                  workspace.setActiveScreen('viewer');
                }}
                onCloseTab={handleCloseTab}
                onReorderTabs={viewer.reorderTabs}
              />

              <Toolbar.Group label="Mode and utilities">
                <Tooltip
                  content={
                    stackState.undoLabel
                      ? `Undo: ${stackState.undoLabel} (Ctrl+Z)`
                      : 'Undo (Ctrl+Z)'
                  }
                >
                  <IconButton
                    aria-label="Undo"
                    size="sm"
                    disabled={!stackState.canUndo}
                    onClick={() => void handleUndo()}
                  >
                    <Undo2 size={15} />
                  </IconButton>
                </Tooltip>

                <Tooltip
                  content={
                    stackState.redoLabel
                      ? `Redo: ${stackState.redoLabel} (Ctrl+Shift+Z)`
                      : 'Redo (Ctrl+Shift+Z)'
                  }
                >
                  <IconButton
                    aria-label="Redo"
                    size="sm"
                    disabled={!stackState.canRedo}
                    onClick={() => void handleRedo()}
                  >
                    <Redo2 size={15} />
                  </IconButton>
                </Tooltip>

                <Tooltip content="Save PDF (Ctrl+S)">
                  <IconButton
                    aria-label="Save PDF"
                    size="sm"
                    disabled={!activeTab}
                    onClick={() => void handleSavePdf()}
                  >
                    <Save size={15} />
                  </IconButton>
                </Tooltip>

                <Button
                  size="sm"
                  variant={mode === 'edit' ? 'primary' : 'secondary'}
                  onClick={handleToggleMode}
                >
                  {mode === 'edit' ? t('app.mode.toggleToRead') : t('app.mode.toggleToEdit')}
                </Button>

                <Tooltip content="Search (Ctrl+F)">
                  <IconButton
                    aria-label="Search document"
                    size="sm"
                    onClick={() => {
                      workspace.setActiveScreen('viewer');
                      workspace.setLeftSidebarSection('search');
                    }}
                  >
                    <Search size={15} />
                  </IconButton>
                </Tooltip>

                <Menu>
                  <Menu.Trigger asChild>
                    <IconButton aria-label={t('app.share')} size="sm">
                      <Share2 size={15} />
                    </IconButton>
                  </Menu.Trigger>
                  <Menu.Content align="end">
                    <Menu.Item onSelect={() => workspace.setActiveScreen('request-signatures')}>
                      Request Signatures
                    </Menu.Item>
                    <Menu.Item onSelect={() => workspace.setAnnotationExportOpen(true)}>
                      Export Annotations
                    </Menu.Item>
                    <Menu.Item onSelect={() => workspace.setActiveScreen('export')}>
                      Export PDF
                    </Menu.Item>
                  </Menu.Content>
                </Menu>

                <Select
                  value={preference}
                  onValueChange={(val) => void setTheme(val as ThemePreference)}
                >
                  <Select.Trigger aria-label={t('app.theme.label')} size="sm" className="w-28">
                    <span className="inline-flex items-center gap-1.5">
                      {resolvedTheme === 'dark' ? (
                        <Moon size={13} />
                      ) : preference === 'system' ? (
                        <Monitor size={13} />
                      ) : (
                        <Sun size={13} />
                      )}
                      <Select.Value />
                    </span>
                  </Select.Trigger>
                  <Select.Content>
                    <Select.Item value="light">{t('app.theme.light')}</Select.Item>
                    <Select.Item value="dark">{t('app.theme.dark')}</Select.Item>
                    <Select.Item value="system">{t('app.theme.system')}</Select.Item>
                  </Select.Content>
                </Select>

                <IconButton
                  aria-label="Toggle right panel"
                  size="sm"
                  active={workspace.rightPanelOpen}
                  onClick={workspace.toggleRightPanel}
                >
                  <PanelRight size={16} />
                </IconButton>
              </Toolbar.Group>
            </Toolbar>

            {/* Secondary Context Toolbar (Read annotations vs Edit toolbar from registry) */}
            {workspace.activeScreen === 'viewer' ? (
              mode === 'edit' ? (
                <EditToolbar
                  tools={editTools}
                  activeToolId={editingStore.activeToolId}
                  onRunTool={(tool) => void tool.run()}
                />
              ) : (
                <AnnotationToolbar
                  tools={annotateTools}
                  activeToolId={annotationStore.activeTool}
                  activeColor={annotationStore.activeColor}
                  activeStampLabel={annotationStore.activeStampLabel}
                  onSelectColor={annotationStore.setActiveColor}
                  onSelectStampLabel={annotationStore.setActiveStampLabel}
                  onClearTool={() => annotationStore.setActiveTool(null)}
                  onRunTool={(tool) => void tool.run()}
                />
              )
            ) : null}

            {workspace.readAloudOpen && activeTab ? (
              <ReadAloudBar
                documentTitle={activeTab.title}
                currentPage={activeTab.currentPage}
                onClose={() => workspace.setReadAloudOpen(false)}
              />
            ) : null}
          </>
        ) : (
          <div className="fixed right-4 top-4 z-30">
            <Button size="sm" variant="secondary" onClick={() => workspace.setFocusMode(false)}>
              {t('app.exitFocusMode')} (F11)
            </Button>
          </div>
        )}

        {/* Main Workspace Split */}
        <div className="flex min-h-0 flex-1 overflow-hidden">
          {!workspace.focusMode && workspace.activeScreen === 'viewer' ? (
            <Sidebar
              collapsed={!workspace.leftSidebarOpen}
              rail={
                <Sidebar.Rail
                  items={RAIL_ITEMS}
                  activeId={workspace.leftSidebarSection}
                  onSelectItem={(id) =>
                    workspace.setLeftSidebarSection(id as LeftSidebarSection)
                  }
                />
              }
            >
              <ViewerSidebarContent
                section={workspace.leftSidebarSection}
                annotationsSlot={
                  <AnnotationsSidebarPanel
                    documentId={activeTab?.id ?? null}
                    onJumpToPage={viewer.setCurrentPage}
                    onOpenExport={() => workspace.setAnnotationExportOpen(true)}
                  />
                }
              />
            </Sidebar>
          ) : null}

          <ScreenRouter
            screen={workspace.activeScreen}
            mode={mode}
            splitView={workspace.splitView}
            onNavigate={workspace.setActiveScreen}
            onToggleSplitView={workspace.toggleSplitView}
            onMarkEdited={() =>
              executeEditCommand(
                'Mark content edited',
                () => setToastMessage('Edited document content'),
                () => setToastMessage('Undid content edit'),
                'edit.mark',
              )
            }
            floatingToolbar={floatingToolbar}
            onCaptureTextSelection={(text, pageNum, screenRects, metrics, scale) => {
              const pdfRects = screenRects.map((rect: IBoundingBox) =>
                screenRectToPdfRect(rect, metrics, scale),
              );
              viewer.setSelectedText(text, pageNum, pdfRects);
            }}
            renderPageOverlay={(documentId: string, metrics: IPageMetrics, scale: number) =>
              mode === 'edit' ? (
                <PdfEditOverlay
                  documentId={documentId}
                  pageNumber={metrics.pageNumber}
                  pageMetrics={metrics}
                  scale={scale}
                  activeToolId={editingStore.activeToolId}
                  selectedTarget={editingStore.selectedTarget}
                  onResolveTextSpans={async (docId, pageNum) => {
                    const res = await pdfjsEngine.extractTextSpans(docId, pageNum);
                    return res.ok ? res.value : [];
                  }}
                  onSelectTarget={(target) => {
                    editingStore.setSelectedTarget(target);
                    workspace.setRightPanelSection('properties');
                  }}
                />
              ) : (
                <>
                  <PdfAnnotationOverlay
                    documentId={documentId}
                    pageNumber={metrics.pageNumber}
                    pageMetrics={metrics}
                    scale={scale}
                    annotations={annotationStore.annotations.filter(
                      (ann) => ann.documentId === documentId && ann.pageNumber === metrics.pageNumber,
                    )}
                    activeTool={annotationStore.activeTool}
                    activeColor={annotationStore.activeColor}
                    activeStampLabel={annotationStore.activeStampLabel}
                    selectedAnnotationId={annotationStore.selectedAnnotationId}
                    onSelectAnnotation={annotationStore.setSelectedAnnotationId}
                    onCreateAnnotation={executeAddAnnotation}
                  />
                  {aiStore.activeCitation?.bbox &&
                  aiStore.activeCitation.pageNumber === metrics.pageNumber &&
                  (!aiStore.activeCitation.documentId ||
                    aiStore.activeCitation.documentId === documentId) ? (
                    (() => {
                      const citeScreen = pdfRectToScreenRect(
                        aiStore.activeCitation.bbox,
                        metrics,
                        scale,
                      );
                      return (
                        <div
                          aria-label="AI citation highlight"
                          style={{
                            left: `${citeScreen.x}px`,
                            top: `${citeScreen.y}px`,
                            width: `${Math.max(20, citeScreen.width)}px`,
                            height: `${Math.max(14, citeScreen.height)}px`,
                          }}
                          className="pointer-events-none absolute z-[6] rounded-xs border-2 border-accent bg-accent-subtle"
                        />
                      );
                    })()
                  ) : null}
                  {acroFormFields.length > 0 && activeTab?.id === documentId ? (
                    <PdfFormOverlay
                      pageNumber={metrics.pageNumber}
                      pageMetrics={metrics}
                      scale={scale}
                      fields={acroFormFields}
                      onCommitFieldValue={async (fieldName, value) => {
                        if (!activeTab?.filePath || !window.pdfStudio?.forms) return;
                        const res = await window.pdfStudio.forms.setField({
                          documentId: activeTab.id,
                          filePath: activeTab.filePath,
                          fieldName,
                          value,
                        });
                        if (res.ok) {
                          setAcroFormFields(res.value);
                          setToastMessage(`Updated form field "${fieldName}"`);
                        } else {
                          setToastMessage(res.error.message);
                        }
                      }}
                    />
                  ) : null}
                </>
              )
            }
          />

          {!workspace.focusMode &&
          workspace.rightPanelOpen &&
          workspace.activeScreen === 'viewer' ? (
            <Panel position="right" className="w-80 shrink-0" scrollable={false}>
              <Tabs
                value={workspace.rightPanelSection}
                onValueChange={(val) =>
                  workspace.setRightPanelSection(val as RightPanelSection)
                }
                className="flex h-full flex-col"
              >
                <div className="border-b border-default px-2.5 py-2">
                  <Tabs.List className="w-full">
                    <Tabs.Trigger value="properties" className="flex-1 text-xs">
                      Properties
                    </Tabs.Trigger>
                    <Tabs.Trigger value="comments" className="flex-1 text-xs">
                      Comments
                    </Tabs.Trigger>
                    <Tabs.Trigger value="ai" className="flex-1 text-xs">
                      AI
                    </Tabs.Trigger>
                  </Tabs.List>
                </div>
                <Tabs.Content value="properties" className="mt-0 flex-1 overflow-y-auto">
                  <PropertiesPanel
                    mode={mode}
                    activeToolLabel={activeEditLabel}
                    selectedText={viewer.selectedText}
                    currentPage={activeTab?.currentPage ?? 1}
                    pageTitle={
                      activeTab?.pages[activeTab.currentPage - 1]?.title ?? 'No page'
                    }
                    editInspectorSlot={
                      editingStore.activeToolId ? (
                        <EditToolInspector
                          activeToolId={editingStore.activeToolId}
                          selectedTarget={editingStore.selectedTarget}
                          currentPage={activeTab?.currentPage ?? 1}
                          hasRealPdf={isRealPdf}
                          busy={editingStore.busy}
                          onApplyTextEdit={({
                            text,
                            fontFamily,
                            fontSizePt,
                            boxWidthPt,
                            coverOriginal,
                          }) => {
                            const bridge = window.pdfStudio?.editing;
                            if (!bridge || !activeTab) return;
                            const target = editingStore.selectedTarget;
                            const bbox = target
                              ? { ...target.bbox, width: boxWidthPt }
                              : { x: 72, y: 660, width: boxWidthPt, height: 24 };
                            void runRealPdfEdit('Text edit', () =>
                              bridge.editText({
                                documentId: activeTab.id,
                                filePath: activeTab.filePath,
                                pageNumber: target?.pageNumber ?? activeTab.currentPage,
                                blockId: target?.blockId ?? `block-${Date.now()}`,
                                nextText: text,
                                fontFamily,
                                fontSizePt,
                                bbox,
                                coverOriginal,
                              }),
                            );
                          }}
                          onApplyImage={(opacity) => {
                            const bridge = window.pdfStudio?.editing;
                            if (!bridge || !activeTab) return;
                            const target = editingStore.selectedTarget;
                            void (async () => {
                              const picked = await bridge.pickImageFile();
                              if (!picked.ok || !picked.value) return;
                              await runRealPdfEdit('Insert image', () =>
                                bridge.insertImage({
                                  documentId: activeTab.id,
                                  filePath: activeTab.filePath,
                                  pageNumber: target?.pageNumber ?? activeTab.currentPage,
                                  imagePath: picked.value ?? '',
                                  bbox: target?.bbox ?? { x: 72, y: 500, width: 180, height: 120 },
                                  opacity,
                                }),
                              );
                            })();
                          }}
                          onApplyLink={({ url, page }) => {
                            const bridge = window.pdfStudio?.editing;
                            if (!bridge || !activeTab) return;
                            const target = editingStore.selectedTarget;
                            void runRealPdfEdit('Add link', () =>
                              bridge.addLink({
                                documentId: activeTab.id,
                                filePath: activeTab.filePath,
                                pageNumber: target?.pageNumber ?? activeTab.currentPage,
                                bbox: target?.bbox ?? { x: 72, y: 680, width: 160, height: 20 },
                                targetUrl: url,
                                targetPage: page,
                              }),
                            );
                          }}
                          onApplyHeaderFooter={({ headerLeft, headerRight, footerCenter }) => {
                            const bridge = window.pdfStudio?.editing;
                            if (!bridge || !activeTab) return;
                            void runRealPdfEdit('Header/Footer', () =>
                              bridge.applyHeaderFooter({
                                documentId: activeTab.id,
                                filePath: activeTab.filePath,
                                headerLeft,
                                headerRight,
                                footerCenter,
                              }),
                            );
                          }}
                          onApplyWatermark={({ text, opacity, rotationDeg, pageRange }) => {
                            const bridge = window.pdfStudio?.editing;
                            if (!bridge || !activeTab) return;
                            void runRealPdfEdit('Watermark', () =>
                              bridge.applyWatermark({
                                documentId: activeTab.id,
                                filePath: activeTab.filePath,
                                text,
                                opacity,
                                rotationDeg,
                                pageRange: pageRange || undefined,
                              }),
                            );
                          }}
                          onApplyBackground={({ colorHex, opacity, pageRange }) => {
                            const bridge = window.pdfStudio?.editing;
                            if (!bridge || !activeTab) return;
                            void runRealPdfEdit('Background', () =>
                              bridge.applyBackground({
                                documentId: activeTab.id,
                                filePath: activeTab.filePath,
                                colorHex,
                                opacity,
                                pageRange: pageRange || undefined,
                              }),
                            );
                          }}
                          onApplyCrop={({ marginPt, applyToAll }) => {
                            const bridge = window.pdfStudio?.editing;
                            if (!bridge || !activeTab) return;
                            const curPage = activeTab.pages[activeTab.currentPage - 1];
                            const w = curPage?.widthPt ?? 612;
                            const h = curPage?.heightPt ?? 792;
                            const target = editingStore.selectedTarget;
                            void runRealPdfEdit('Crop box', () =>
                              bridge.setCropBox({
                                documentId: activeTab.id,
                                filePath: activeTab.filePath,
                                pageNumber: target?.pageNumber ?? activeTab.currentPage,
                                cropBox: target?.bbox ?? {
                                  x: marginPt,
                                  y: marginPt,
                                  width: Math.max(72, w - marginPt * 2),
                                  height: Math.max(72, h - marginPt * 2),
                                },
                                applyToAllPages: applyToAll,
                              }),
                            );
                          }}
                        />
                      ) : undefined
                    }
                    onRecordEdit={(label, apply, revert) =>
                      executeEditCommand(label, apply, revert, 'edit.property')
                    }
                  />
                </Tabs.Content>
                <Tabs.Content value="comments" className="mt-0 flex-1 overflow-y-auto">
                  <CommentsPanel
                    documentId={activeTab?.id ?? null}
                    currentPage={activeTab?.currentPage ?? 1}
                    onJumpToPage={viewer.setCurrentPage}
                    onMarkDirty={() => {
                      if (activeTab && viewer.pdfjsSessionIds[activeTab.id]) {
                        viewer.setDirty(true);
                      }
                    }}
                  />
                </Tabs.Content>
                <Tabs.Content value="ai" className="mt-0 flex-1 overflow-y-auto">
                  <AiAssistantPanel
                    documentId={activeTab?.id ?? null}
                    documentTitle={activeTab?.title ?? 'Document'}
                    activeTab={activeTab}
                    openTabs={viewer.tabs}
                    pdfjsSessionIds={viewer.pdfjsSessionIds}
                    onJumpToPage={viewer.setCurrentPage}
                    onJumpToCitation={(citation) => {
                      if (citation.documentId && citation.documentId !== activeTab?.id) {
                        viewer.setActiveTab(citation.documentId);
                      }
                      viewer.setCurrentPage(citation.pageNumber);
                    }}
                  />
                </Tabs.Content>
              </Tabs>
            </Panel>
          ) : null}
        </div>

        {!workspace.focusMode ? <ViewerStatusBar /> : null}

        {/* Global Modals & Overlays */}
        <CommandPalette
          open={workspace.commandPaletteOpen}
          onOpenChange={workspace.setCommandPaletteOpen}
          registry={toolRegistry}
          currentMode={mode}
        />

        <ConfirmDialog
          open={workspace.unsavedDialogOpen}
          onOpenChange={(open) => {
            workspace.setUnsavedDialogOpen(open);
            if (!open) setPendingUnsavedAction(null);
          }}
          title={t('unsaved.title')}
          description={t('unsaved.description')}
          confirmLabel={t('common.save')}
          extraActions={
            <>
              <Button
                variant="secondary"
                onClick={() => {
                  void handleSavePdfAs().then((saved) => {
                    if (!saved) return;
                    const action = pendingUnsavedAction;
                    workspace.setUnsavedDialogOpen(false);
                    setPendingUnsavedAction(null);
                    if (action?.type === 'close-tab') {
                      viewer.closeTab(action.tabId);
                    } else {
                      void modeController.exitEditMode({
                        hasUnsavedChanges: true,
                        onUnsavedChanges: async () => 'save',
                      });
                    }
                  });
                }}
              >
                {t('common.saveAs')}
              </Button>
              <Button
                variant="secondary"
                onClick={() => {
                  const action = pendingUnsavedAction;
                  viewer.setDirty(false);
                  workspace.setUnsavedDialogOpen(false);
                  setPendingUnsavedAction(null);
                  if (action?.type === 'close-tab') {
                    viewer.closeTab(action.tabId);
                  } else {
                    void modeController.exitEditMode({
                      hasUnsavedChanges: true,
                      onUnsavedChanges: async () => 'discard',
                    });
                  }
                }}
              >
                {t('common.discard')}
              </Button>
            </>
          }
          onCancel={() => setPendingUnsavedAction(null)}
          onConfirm={() => {
            void handleSavePdf().then((saved) => {
              if (!saved) return;
              const action = pendingUnsavedAction;
              workspace.setUnsavedDialogOpen(false);
              setPendingUnsavedAction(null);
              if (action?.type === 'close-tab') {
                viewer.closeTab(action.tabId);
              } else {
                void modeController.exitEditMode({
                  hasUnsavedChanges: true,
                  onUnsavedChanges: async () => 'save',
                });
              }
            });
          }}
        />

        <AnnotationExportDialog
          open={workspace.annotationExportOpen}
          onOpenChange={workspace.setAnnotationExportOpen}
          documentId={activeTab?.id ?? null}
        />

        <LookupPopover
          open={lookupState.open}
          onOpenChange={(open) => setLookupState((prev) => ({ ...prev, open }))}
          term={lookupState.term}
          initialTab={lookupState.tab}
        />

        {toastMessage ? (
          <Toast open onOpenChange={(open) => !open && setToastMessage(null)}>
            <Toast.Title>{toastMessage}</Toast.Title>
            <Toast.Close />
          </Toast>
        ) : null}
        <Toast.Viewport />
      </div>
    </Toast.Provider>
  );
}
