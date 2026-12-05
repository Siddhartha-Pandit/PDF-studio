import { create } from 'zustand';
import type {
  DocumentLoadErrorKind,
  IDocumentTab,
  ViewMode,
  ZoomMode,
} from '@shared/domain';
import type { ScreenViewStatus } from '@renderer/design-system';
import { mockDocumentService } from './services';

export interface IViewerStoreState {
  readonly tabs: readonly IDocumentTab[];
  readonly activeTabId: string | null;
  readonly viewStatus: ScreenViewStatus;
  readonly errorKind: DocumentLoadErrorKind;
  readonly searchQuery: string;
  readonly selectedText: string | null;
  readonly selectedPage: number | null;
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
  setSelectedText: (text: string | null, page?: number | null) => void;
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

export const useViewerStore = create<IViewerStoreState>((set) => ({
  tabs: initialTabs,
  activeTabId: initialTabs[0]?.id ?? null,
  viewStatus: 'ready',
  errorKind: 'corrupt',
  searchQuery: '',
  selectedText: null,
  selectedPage: null,

  setActiveTab: (id) => set({ activeTabId: id, viewStatus: 'ready' }),

  openTab: (tab) =>
    set((state) => {
      const exists = state.tabs.some((item) => item.id === tab.id);
      return {
        tabs: exists ? state.tabs : [...state.tabs, tab],
        activeTabId: tab.id,
        viewStatus: 'ready',
      };
    }),

  closeTab: (id) =>
    set((state) => {
      const nextTabs = state.tabs.filter((tab) => tab.id !== id);
      const nextActive =
        state.activeTabId === id ? (nextTabs[0]?.id ?? null) : state.activeTabId;
      return {
        tabs: nextTabs,
        activeTabId: nextActive,
        viewStatus: nextTabs.length === 0 ? 'empty' : state.viewStatus,
      };
    }),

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

  setCurrentPage: (page) =>
    set((state) => ({
      tabs: updateActiveTab(state.tabs, state.activeTabId, (tab) => ({
        ...tab,
        currentPage: Math.max(1, Math.min(tab.pageCount, page)),
      })),
    })),

  setZoomPercent: (zoom) =>
    set((state) => ({
      tabs: updateActiveTab(state.tabs, state.activeTabId, (tab) => ({
        ...tab,
        zoomPercent: Math.max(25, Math.min(400, zoom)),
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
    set({ viewStatus, errorKind }),

  setSearchQuery: (searchQuery) => set({ searchQuery }),

  setSelectedText: (selectedText, selectedPage = null) =>
    set({ selectedText, selectedPage }),
}));
