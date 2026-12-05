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
  Search,
  Share2,
  Sun,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  AnnotationType,
  AppMode,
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
import { t, useHotkey } from '@renderer/lib';
import { AiAssistantPanel } from '@renderer/features/ai';
import {
  AnnotationExportDialog,
  AnnotationsSidebarPanel,
  AnnotationToolbar,
  CommentsPanel,
  SelectionFloatingToolbar,
  useAnnotationStore,
} from '@renderer/features/annotations';
import { CommandPalette } from '@renderer/features/command-palette';
import { EditToolbar, PropertiesPanel } from '@renderer/features/editing';
import { LookupPopover } from '@renderer/features/lookup';
import {
  DocumentTabs,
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

export function AppShell(): JSX.Element {
  const { modeController, toolRegistry, shortcutRegistry } = useRendererServices();
  const { preference, resolvedTheme, setTheme } = useTheme();
  const workspace = useWorkspaceStore();
  const viewer = useViewerStore();
  const annotationStore = useAnnotationStore();

  const [mode, setMode] = useState<AppMode>(() => modeController.getMode());
  const [activeEditToolId, setActiveEditToolId] = useState<string | null>(null);
  const [lookupState, setLookupState] = useState<{
    open: boolean;
    term: string;
    tab: 'define' | 'translate';
  }>({ open: false, term: '', tab: 'define' });
  const [toastMessage, setToastMessage] = useState<string | null>(null);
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
        setActiveEditToolId(toolId);
        workspace.setActiveScreen('viewer');
        setToastMessage(`Active edit tool: ${toolId}`);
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
      workspace.setUnsavedDialogOpen(true);
      return;
    }
    void modeController.exitEditMode({ hasUnsavedChanges: false });
  }, [mode, modeController, activeTab, workspace]);

  useHotkey(shortcutRegistry.get('mode.toggleEdit').currentCombo, handleToggleMode);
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
  const activeEditLabel = activeEditToolId
    ? (toolRegistry.getById(activeEditToolId)?.label ?? null)
    : null;

  const floatingToolbar = viewer.selectedText ? (
    <SelectionFloatingToolbar
      selectedText={viewer.selectedText}
      activeColor={annotationStore.activeColor}
      onHighlight={(color) => {
        annotationStore.setActiveColor(color);
        if (activeTab) {
          annotationStore.addAnnotation({
            documentId: activeTab.id,
            pageNumber: viewer.selectedPage ?? activeTab.currentPage,
            type: 'highlight',
            color,
            quote: viewer.selectedText ?? '',
            comment: '',
            author: 'You',
          });
        }
        viewer.setSelectedText(null);
        setToastMessage(`Highlighted (${color})`);
      }}
      onAnnotate={(type) => {
        if (activeTab) {
          annotationStore.addAnnotation({
            documentId: activeTab.id,
            pageNumber: viewer.selectedPage ?? activeTab.currentPage,
            type,
            color: annotationStore.activeColor,
            quote: viewer.selectedText ?? '',
            comment: type === 'note' ? 'New note' : '',
            author: 'You',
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
        workspace.setRightPanelSection('ai');
        viewer.setSelectedText(null);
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
                onCloseTab={viewer.closeTab}
                onReorderTabs={viewer.reorderTabs}
              />

              <Toolbar.Group label="Mode and utilities">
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
                  activeToolId={activeEditToolId}
                  onRunTool={(tool) => void tool.run()}
                />
              ) : (
                <AnnotationToolbar
                  tools={annotateTools}
                  activeToolId={annotationStore.activeTool}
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
            floatingToolbar={floatingToolbar}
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
                  />
                </Tabs.Content>
                <Tabs.Content value="comments" className="mt-0 flex-1 overflow-y-auto">
                  <CommentsPanel
                    documentId={activeTab?.id ?? null}
                    currentPage={activeTab?.currentPage ?? 1}
                  />
                </Tabs.Content>
                <Tabs.Content value="ai" className="mt-0 flex-1 overflow-y-auto">
                  <AiAssistantPanel
                    documentTitle={activeTab?.title ?? 'Document'}
                    onJumpToPage={viewer.setCurrentPage}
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
        />

        <ConfirmDialog
          open={workspace.unsavedDialogOpen}
          onOpenChange={workspace.setUnsavedDialogOpen}
          title={t('unsaved.title')}
          description={t('unsaved.description')}
          confirmLabel={t('common.save')}
          extraActions={
            <Button
              variant="secondary"
              onClick={() => {
                viewer.setDirty(false);
                workspace.setUnsavedDialogOpen(false);
                void modeController.exitEditMode({
                  hasUnsavedChanges: true,
                  onUnsavedChanges: async () => 'discard',
                });
              }}
            >
              {t('common.discard')}
            </Button>
          }
          onConfirm={() => {
            viewer.setDirty(false);
            workspace.setUnsavedDialogOpen(false);
            void modeController.exitEditMode({
              hasUnsavedChanges: true,
              onUnsavedChanges: async () => 'save',
            });
            setToastMessage('Saved changes');
          }}
        />

        <AnnotationExportDialog
          open={workspace.annotationExportOpen}
          onOpenChange={workspace.setAnnotationExportOpen}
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
