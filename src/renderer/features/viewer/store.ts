import { create } from 'zustand';
import type {
  DocumentLoadErrorKind,
  IBoundingBox,
  IDocumentRecord,
  IDocumentTab,
  IPdfPageModel,
  ISearchHit,
  ViewMode,
  ZoomMode,
} from '@shared/domain';
import type { ScreenViewStatus } from '@renderer/design-system';
import { pdfjsEngine } from './pdfjsEngine';
import { mockDocumentService } from './services';

export interface IPendingEncryptedSource {
  readonly id: string;
  readonly title: string;
  readonly filePath?: string;
  readonly sizeBytes?: number;
  readonly bytes?: Uint8Array;
}

export interface IViewerStoreState {
  readonly tabs: readonly IDocumentTab[];
  readonly activeTabId: string | null;
  readonly pdfjsSessionIds: Readonly<Record<string, boolean>>;
  readonly recents: readonly IDocumentRecord[];
  readonly viewStatus: ScreenViewStatus;
  readonly errorKind: DocumentLoadErrorKind;
  readonly errorMessage: string | null;
  readonly pendingEncryptedSource: IPendingEncryptedSource | null;
  readonly searchQuery: string;
  readonly searchResults: readonly ISearchHit[];
  readonly searching: boolean;
  readonly selectedText: string | null;
  readonly selectedPage: number | null;
  readonly selectedPdfRects: readonly IBoundingBox[];
  setActiveTab: (id: string) => void;
  openTab: (tab: IDocumentTab) => void;
  closeTab: (id: string) => void;
  reorderTabs: (fromId: string, toId: string) => void;
  setCurrentPage: (page: number) => void;
  setZoomPercent: (zoom: number) => void;
  setZoomMode: (mode: ZoomMode) => void;
  setViewMode: (mode: ViewMode) => void;
  toggleLayerVisibility: (layerId: string) => void;
  setDirty: (dirty: boolean) => void;
  setViewStatus: (status: ScreenViewStatus, errorKind?: DocumentLoadErrorKind) => void;
  setSearchQuery: (query: string) => void;
  runSearch: (query: string) => Promise<void>;
  setSelectedText: (
    text: string | null,
    page?: number | null,
    pdfRects?: readonly IBoundingBox[],
  ) => void;
  updateActiveTabFilePath: (filePath: string) => void;
  refreshRecents: () => Promise<void>;
  openFromDialog: () => Promise<void>;
  openFilePath: (filePath: string, password?: string) => Promise<void>;
  openDroppedFiles: (files: readonly File[]) => Promise<void>;
  submitPassword: (password: string) => Promise<void>;
}

const initialTabs = mockDocumentService.getInitialTabs();

function updateActiveTab(
  tabs: readonly IDocumentTab[],
  activeTabId: string | null,
  updater: (tab: IDocumentTab) => IDocumentTab,
): readonly IDocumentTab[] {
  if (!activeTabId) return tabs;
  return tabs.map((tab) => (tab.id === activeTabId ? updater(tab) : tab));
}

function buildPlaceholderPages(
  pageCount: number,
  widthPt: number,
  heightPt: number,
  rotation: 0 | 90 | 180 | 270,
): readonly IPdfPageModel[] {
  return Array.from({ length: pageCount }, (_, index) => ({
    pageNumber: index + 1,
    widthPt,
    heightPt,
    title: `Page ${index + 1}`,
    paragraphs: [],
    rotation,
  }));
}

export const useViewerStore = create<IViewerStoreState>((set, get) => {
  const openPdfSource = async (source: IPendingEncryptedSource, password?: string): Promise<void> => {
    set({
      viewStatus: 'loading',
      errorMessage: null,
      pendingEncryptedSource: null,
    });

    const opened = await pdfjsEngine.openSession({
      sessionId: source.id,
      filePath: source.filePath,
      sizeBytes: source.sizeBytes,
      bytes: source.bytes,
      password,
    });

    if (!opened.ok) {
      if (opened.error.code === 'PASSWORD_REQUIRED' || opened.error.code === 'INVALID_PASSWORD') {
        set({
          viewStatus: 'error',
          errorKind: 'password',
          errorMessage: opened.error.message,
          pendingEncryptedSource: source,
        });
        return;
      }
      set({
        viewStatus: 'error',
        errorKind: 'corrupt',
        errorMessage: opened.error.message,
      });
      return;
    }

    const meta = opened.value;
    const newTab: IDocumentTab = {
      id: source.id,
      title: source.title,
      filePath: source.filePath ?? source.title,
      pageCount: meta.pageCount,
      currentPage: 1,
      zoomPercent: 100,
      zoomMode: 'fit-width',
      viewMode: 'continuous',
      dirty: false,
      passwordProtected: Boolean(password),
      pages: buildPlaceholderPages(
        meta.pageCount,
        meta.defaultPageMetrics.widthPt,
        meta.defaultPageMetrics.heightPt,
        meta.defaultPageMetrics.rotation,
      ),
      outline: meta.outline,
      attachments: [],
      layers: [{ id: 'pdfjs-body', name: 'Document Content', visible: true }],
    };

    if (window.pdfStudio?.document && source.filePath) {
      void window.pdfStudio.document.updateRecentPage(source.id, 1, meta.pageCount);
      void get().refreshRecents();
    }

    set((state) => ({
      tabs: [...state.tabs.filter((t) => t.id !== newTab.id), newTab],
      activeTabId: newTab.id,
      pdfjsSessionIds: { ...state.pdfjsSessionIds, [newTab.id]: true },
      viewStatus: 'ready',
      errorMessage: null,
      pendingEncryptedSource: null,
      searchResults: [],
      selectedText: null,
    }));
  };

  return {
    tabs: initialTabs,
    activeTabId: initialTabs[0]?.id ?? null,
    pdfjsSessionIds: {},
    recents: [],
    viewStatus: 'ready',
    errorKind: 'corrupt',
    errorMessage: null,
    pendingEncryptedSource: null,
    searchQuery: '',
    searchResults: [],
    searching: false,
    selectedText: null,
    selectedPage: null,
    selectedPdfRects: [],

    setActiveTab: (id) => set({ activeTabId: id, viewStatus: 'ready', searchResults: [] }),

    openTab: (tab) =>
      set((state) => {
        const exists = state.tabs.some((item) => item.id === tab.id);
        return {
          tabs: exists ? state.tabs : [...state.tabs, tab],
          activeTabId: tab.id,
          viewStatus: 'ready',
          searchResults: [],
        };
      }),

    closeTab: (id) => {
      if (get().pdfjsSessionIds[id]) {
        pdfjsEngine.closeSession(id);
      }
      set((state) => {
        const nextTabs = state.tabs.filter((tab) => tab.id !== id);
        const nextActive =
          state.activeTabId === id ? (nextTabs[0]?.id ?? null) : state.activeTabId;
        const nextSessions = { ...state.pdfjsSessionIds };
        delete nextSessions[id];
        return {
          tabs: nextTabs,
          activeTabId: nextActive,
          pdfjsSessionIds: nextSessions,
          viewStatus: nextTabs.length === 0 ? 'empty' : 'ready',
        };
      });
    },

    reorderTabs: (fromId, toId) =>
      set((state) => {
        if (fromId === toId) return state;
        const list = [...state.tabs];
        const fromIndex = list.findIndex((t) => t.id === fromId);
        const toIndex = list.findIndex((t) => t.id === toId);
        if (fromIndex === -1 || toIndex === -1) return state;
        const [moved] = list.splice(fromIndex, 1);
        if (!moved) return state;
        list.splice(toIndex, 0, moved);
        return { tabs: list };
      }),

    setCurrentPage: (page) => {
      set((state) => ({
        tabs: updateActiveTab(state.tabs, state.activeTabId, (tab) => {
          const clamped = Math.max(1, Math.min(tab.pageCount, page));
          if (state.pdfjsSessionIds[tab.id] && window.pdfStudio?.document) {
            void window.pdfStudio.document.updateRecentPage(tab.id, clamped, tab.pageCount);
          }
          return { ...tab, currentPage: clamped };
        }),
      }));
    },

    setZoomPercent: (zoom) =>
      set((state) => ({
        tabs: updateActiveTab(state.tabs, state.activeTabId, (tab) => ({
          ...tab,
          zoomPercent: Math.max(25, Math.min(400, Math.round(zoom))),
          zoomMode: 'custom',
        })),
      })),

    setZoomMode: (zoomMode) =>
      set((state) => ({
        tabs: updateActiveTab(state.tabs, state.activeTabId, (tab) => ({
          ...tab,
          zoomMode,
          zoomPercent: zoomMode === 'fit-width' ? 110 : zoomMode === 'fit-page' ? 85 : tab.zoomPercent,
        })),
      })),

    setViewMode: (viewMode) =>
      set((state) => ({
        tabs: updateActiveTab(state.tabs, state.activeTabId, (tab) => ({
          ...tab,
          viewMode,
        })),
      })),

    toggleLayerVisibility: (layerId) =>
      set((state) => ({
        tabs: updateActiveTab(state.tabs, state.activeTabId, (tab) => ({
          ...tab,
          layers: tab.layers.map((layer) =>
            layer.id === layerId ? { ...layer, visible: !layer.visible } : layer,
          ),
        })),
      })),

    setDirty: (dirty) =>
      set((state) => ({
        tabs: updateActiveTab(state.tabs, state.activeTabId, (tab) => ({
          ...tab,
          dirty,
        })),
      })),

    setViewStatus: (viewStatus, errorKind = 'corrupt') =>
      set({ viewStatus, errorKind, errorMessage: null }),

    setSearchQuery: (searchQuery) => {
      set({ searchQuery });
      void get().runSearch(searchQuery);
    },

    runSearch: async (query) => {
      const state = get();
      const activeTab = state.tabs.find((tab) => tab.id === state.activeTabId);
      if (!activeTab || !query.trim()) {
        set({ searchResults: [], searching: false });
        return;
      }

      if (state.pdfjsSessionIds[activeTab.id]) {
        set({ searching: true });
        const hits = await pdfjsEngine.searchAllPages(activeTab.id, query);
        if (get().searchQuery === query) {
          set({ searchResults: hits, searching: false });
        }
        return;
      }

      const mockHits = mockDocumentService.searchDocument(activeTab, query);
      set({ searchResults: mockHits, searching: false });
    },

    setSelectedText: (selectedText, selectedPage = null, selectedPdfRects = []) =>
      set({ selectedText, selectedPage, selectedPdfRects }),

    updateActiveTabFilePath: (filePath) =>
      set((state) => ({
        tabs: updateActiveTab(state.tabs, state.activeTabId, (tab) => ({
          ...tab,
          filePath,
          title: filePath.split(/[\\/]/).pop() ?? tab.title,
          dirty: false,
        })),
      })),

    refreshRecents: async () => {
      const bridge = window.pdfStudio?.document;
      if (!bridge) return;
      const res = await bridge.listRecent(15);
      if (res.ok) {
        set({ recents: res.value });
      }
    },

    openFromDialog: async () => {
      const bridge = window.pdfStudio?.document;
      if (!bridge) return;
      const res = await bridge.openDialog();
      if (!res.ok) {
        set({ viewStatus: 'error', errorKind: 'corrupt', errorMessage: res.error.message });
        return;
      }
      for (const descriptor of res.value) {
        await openPdfSource({
          id: descriptor.id,
          title: descriptor.title,
          filePath: descriptor.filePath,
          sizeBytes: descriptor.sizeBytes,
        });
      }
    },

    openFilePath: async (filePath, password) => {
      const bridge = window.pdfStudio?.document;
      if (!bridge) return;
      set({ viewStatus: 'loading', errorMessage: null });
      const res = await bridge.openPath(filePath);
      if (!res.ok) {
        set({ viewStatus: 'error', errorKind: 'corrupt', errorMessage: res.error.message });
        return;
      }
      await openPdfSource(
        {
          id: res.value.id,
          title: res.value.title,
          filePath: res.value.filePath,
          sizeBytes: res.value.sizeBytes,
        },
        password,
      );
    },

    openDroppedFiles: async (files) => {
      const pdfFiles = files.filter(
        (file) => file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf'),
      );
      if (pdfFiles.length === 0) return;

      const bridge = window.pdfStudio?.document;
      for (const file of pdfFiles) {
        const nativePath = bridge?.getPathForFile(file) ?? null;
        if (nativePath) {
          await get().openFilePath(nativePath);
        } else {
          const buffer = await file.arrayBuffer();
          await openPdfSource({
            id: `drop-${file.name}-${file.size}`,
            title: file.name,
            bytes: new Uint8Array(buffer),
          });
        }
      }
    },

    submitPassword: async (password) => {
      const pending = get().pendingEncryptedSource;
      if (!pending) return;
      await openPdfSource(pending, password);
    },
  };
});
