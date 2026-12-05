import { create } from 'zustand';
import type { IBoundingBox } from '@shared/domain';

export interface ISelectedEditTarget {
  readonly documentId: string;
  readonly pageNumber: number;
  readonly blockId: string;
  readonly bbox: IBoundingBox;
  readonly text: string;
  readonly fontName?: string;
  readonly fontSizePt?: number;
  readonly isNewBlock?: boolean;
}

export interface IEditingStoreState {
  readonly activeToolId: string | null;
  readonly selectedTarget: ISelectedEditTarget | null;
  readonly busy: boolean;
  setActiveToolId: (toolId: string | null) => void;
  setSelectedTarget: (target: ISelectedEditTarget | null) => void;
  setBusy: (busy: boolean) => void;
}

export const useEditingStore = create<IEditingStoreState>((set) => ({
  activeToolId: null,
  selectedTarget: null,
  busy: false,

  setActiveToolId: (activeToolId) => set({ activeToolId }),
  setSelectedTarget: (selectedTarget) => set({ selectedTarget }),
  setBusy: (busy) => set({ busy }),
}));
