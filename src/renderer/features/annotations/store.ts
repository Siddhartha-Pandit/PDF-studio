import { create } from 'zustand';
import {
  ok,
  type AnnotationColorKey,
  type AnnotationType,
  type IAnnotationGeometry,
  type ICommand,
} from '@shared/domain';
import { mockAnnotationService } from './services';

export interface IAnnotationStoreState {
  readonly annotations: readonly IAnnotationGeometry[];
  readonly activeColor: AnnotationColorKey;
  readonly activeTool: AnnotationType | null;
  readonly activeStampLabel: string;
  readonly selectedAnnotationId: string | null;
  readonly tagFilter: string;
  readonly colorFilter: AnnotationColorKey | 'all';
  setActiveColor: (color: AnnotationColorKey) => void;
  setActiveTool: (tool: AnnotationType | null) => void;
  setActiveStampLabel: (label: string) => void;
  setSelectedAnnotationId: (id: string | null) => void;
  setTagFilter: (tag: string) => void;
  setColorFilter: (color: AnnotationColorKey | 'all') => void;
  loadDocumentAnnotations: (documentId: string, filePath?: string) => Promise<void>;
  addAnnotation: (item: Omit<IAnnotationGeometry, 'id' | 'createdAt'>) => IAnnotationGeometry;
  createAddCommand: (item: Omit<IAnnotationGeometry, 'id' | 'createdAt'>) => ICommand<IAnnotationGeometry>;
  updateComment: (id: string, comment: string) => void;
  updateTag: (id: string, tag: string) => void;
  removeAnnotation: (id: string) => void;
}

const initialGeometryAnnotations: readonly IAnnotationGeometry[] =
  mockAnnotationService.getInitialAnnotations().map((ann, idx) => ({
    ...ann,
    rects: [{ x: 72, y: 660 - idx * 60, width: 320, height: 18 }],
  }));

export const useAnnotationStore = create<IAnnotationStoreState>((set) => ({
  annotations: initialGeometryAnnotations,
  activeColor: 'yellow',
  activeTool: null,
  activeStampLabel: 'APPROVED',
  selectedAnnotationId: null,
  tagFilter: '',
  colorFilter: 'all',

  setActiveColor: (activeColor) => set({ activeColor }),
  setActiveTool: (activeTool) => set({ activeTool }),
  setActiveStampLabel: (activeStampLabel) => set({ activeStampLabel }),
  setSelectedAnnotationId: (selectedAnnotationId) => set({ selectedAnnotationId }),
  setTagFilter: (tagFilter) => set({ tagFilter }),
  setColorFilter: (colorFilter) => set({ colorFilter }),

  loadDocumentAnnotations: async (documentId, filePath) => {
    const bridge = window.pdfStudio?.annotation;
    if (!bridge || !filePath) {
      return;
    }
    const res = await bridge.list(documentId, filePath);
    if (!res.ok) {
      return;
    }
    set((state) => ({
      annotations: [
        ...res.value,
        ...state.annotations.filter((ann) => ann.documentId !== documentId),
      ],
    }));
  },

  addAnnotation: (item) => {
    const created: IAnnotationGeometry = {
      ...item,
      id: `ann-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      createdAt: new Date().toLocaleTimeString(),
    };
    set((state) => ({
      annotations: [created, ...state.annotations],
      selectedAnnotationId: created.id,
    }));
    return created;
  },

  createAddCommand: (item) => {
    const createdId = `ann-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const snapshot: IAnnotationGeometry = {
      ...item,
      id: createdId,
      createdAt: new Date().toLocaleTimeString(),
    };

    return {
      id: `cmd-${createdId}`,
      type: `annotation.add.${item.type}`,
      label: `Add ${item.type}`,
      mode: 'annotate',
      execute: () => {
        set((state) => ({
          annotations: [snapshot, ...state.annotations.filter((a) => a.id !== createdId)],
          selectedAnnotationId: createdId,
        }));
        return ok(snapshot);
      },
      undo: () => {
        set((state) => ({
          annotations: state.annotations.filter((a) => a.id !== createdId),
          selectedAnnotationId:
            state.selectedAnnotationId === createdId ? null : state.selectedAnnotationId,
        }));
        return ok(undefined);
      },
      serialize: () => ({
        id: `cmd-${createdId}`,
        type: `annotation.add.${item.type}`,
        mode: 'annotate',
        payload: {
          documentId: snapshot.documentId,
          pageNumber: snapshot.pageNumber,
          annotationId: snapshot.id,
        },
        timestamp: Date.now(),
      }),
    };
  },

  updateComment: (id, comment) =>
    set((state) => ({
      annotations: state.annotations.map((ann) =>
        ann.id === id ? { ...ann, comment } : ann,
      ),
    })),

  updateTag: (id, tag) =>
    set((state) => ({
      annotations: state.annotations.map((ann) =>
        ann.id === id ? { ...ann, tag: tag.trim() || undefined } : ann,
      ),
    })),

  removeAnnotation: (id) =>
    set((state) => ({
      annotations: state.annotations.filter((ann) => ann.id !== id),
      selectedAnnotationId:
        state.selectedAnnotationId === id ? null : state.selectedAnnotationId,
    })),
}));

export function getDocumentAnnotations(documentId: string): readonly IAnnotationGeometry[] {
  return useAnnotationStore.getState().annotations.filter((a) => a.documentId === documentId);
}
