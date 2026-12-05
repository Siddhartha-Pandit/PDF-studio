import { create } from 'zustand';
import type { AppScreenId, LeftSidebarSection, RightPanelSection } from '@shared/domain';

export interface IWorkspaceState {
  readonly activeScreen: AppScreenId;
  readonly leftSidebarOpen: boolean;
  readonly leftSidebarSection: LeftSidebarSection;
  readonly rightPanelOpen: boolean;
  readonly rightPanelSection: RightPanelSection;
  readonly focusMode: boolean;
  readonly splitView: boolean;
  readonly commandPaletteOpen: boolean;
  readonly readAloudOpen: boolean;
  readonly annotationExportOpen: boolean;
  readonly unsavedDialogOpen: boolean;
  readonly activeToolNotice: string | null;
  setActiveScreen: (screen: AppScreenId) => void;
  setLeftSidebarSection: (section: LeftSidebarSection) => void;
  toggleLeftSidebar: () => void;
  setRightPanelSection: (section: RightPanelSection) => void;
  toggleRightPanel: () => void;
  toggleFocusMode: () => void;
  setFocusMode: (value: boolean) => void;
  toggleSplitView: () => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setReadAloudOpen: (open: boolean) => void;
  setAnnotationExportOpen: (open: boolean) => void;
  setUnsavedDialogOpen: (open: boolean) => void;
  setActiveToolNotice: (notice: string | null) => void;
}

export const useWorkspaceStore = create<IWorkspaceState>((set) => ({
  activeScreen: 'viewer',
  leftSidebarOpen: true,
  leftSidebarSection: 'thumbnails',
  rightPanelOpen: true,
  rightPanelSection: 'properties',
  focusMode: false,
  splitView: false,
  commandPaletteOpen: false,
  readAloudOpen: false,
  annotationExportOpen: false,
  unsavedDialogOpen: false,
  activeToolNotice: null,
  setActiveScreen: (activeScreen) => set({ activeScreen }),
  setLeftSidebarSection: (leftSidebarSection) =>
    set({ leftSidebarSection, leftSidebarOpen: true }),
  toggleLeftSidebar: () => set((s) => ({ leftSidebarOpen: !s.leftSidebarOpen })),
  setRightPanelSection: (rightPanelSection) =>
    set({ rightPanelSection, rightPanelOpen: true }),
  toggleRightPanel: () => set((s) => ({ rightPanelOpen: !s.rightPanelOpen })),
  toggleFocusMode: () => set((s) => ({ focusMode: !s.focusMode })),
  setFocusMode: (focusMode) => set({ focusMode }),
  toggleSplitView: () => set((s) => ({ splitView: !s.splitView })),
  setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),
  setReadAloudOpen: (readAloudOpen) => set({ readAloudOpen }),
  setAnnotationExportOpen: (annotationExportOpen) => set({ annotationExportOpen }),
  setUnsavedDialogOpen: (unsavedDialogOpen) => set({ unsavedDialogOpen }),
  setActiveToolNotice: (activeToolNotice) => set({ activeToolNotice }),
}));
