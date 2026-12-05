import { create } from 'zustand';
import type {
  AnnotationColorKey,
  AnnotationType,
  IAnnotationItem,
} from '@shared/domain';
import { mockAnnotationService } from './services';

export interface IAnnotationStoreState {
  readonly annotations: readonly IAnnotationItem[];
  readonly activeColor: AnnotationColorKey;
  readonly activeTool: AnnotationType | null;
  setActiveColor: (color: AnnotationColorKey) => void;
  setActiveTool: (tool: AnnotationType | null) => void;
  addAnnotation: (item: Omit<IAnnotationItem, 'id' | 'createdAt'>) => void;
  updateComment: (id: string, comment: string) => void;
  removeAnnotation: (id: string) => void;
}

export const useAnnotationStore = create<IAnnotationStoreState>((set) => ({
  annotations: mockAnnotationService.getInitialAnnotations(),
  activeColor: 'yellow',
  activeTool: null,

  setActiveColor: (activeColor) => set({ activeColor }),
  setActiveTool: (activeTool) => set({ activeTool }),

  addAnnotation: (item) =>
    set((state) => ({
      annotations: [
        {
          ...item,
          id: `ann-${Date.now()}`,
          createdAt: 'Just now',
        },
        ...state.annotations,
      ],
    })),

  updateComment: (id, comment) =>
    set((state) => ({
      annotations: state.annotations.map((ann) =>
        ann.id === id ? { ...ann, comment } : ann,
      ),
    })),

  removeAnnotation: (id) =>
    set((state) => ({
      annotations: state.annotations.filter((ann) => ann.id !== id),
    })),
}));
