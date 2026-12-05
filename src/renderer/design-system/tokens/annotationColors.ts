export type AnnotationColorId = 'yellow' | 'green' | 'blue' | 'pink' | 'orange';

export interface IAnnotationColorDefinition {
  readonly id: AnnotationColorId;
  readonly labelKey: string;
  readonly hex: string;
  readonly strokeHex: string;
}

/**
 * Content-only annotation colors (not UI theme tokens; see CLAUDE.md section 6).
 */
export const ANNOTATION_COLORS: readonly IAnnotationColorDefinition[] = [
  {
    id: 'yellow',
    labelKey: 'annotation.color.yellow',
    hex: '#FDE047',
    strokeHex: '#CA8A04',
  },
  {
    id: 'green',
    labelKey: 'annotation.color.green',
    hex: '#86EFAC',
    strokeHex: '#16A34A',
  },
  {
    id: 'blue',
    labelKey: 'annotation.color.blue',
    hex: '#93C5FD',
    strokeHex: '#2563EB',
  },
  {
    id: 'pink',
    labelKey: 'annotation.color.pink',
    hex: '#F9A8D4',
    strokeHex: '#DB2777',
  },
  {
    id: 'orange',
    labelKey: 'annotation.color.orange',
    hex: '#FDBA74',
    strokeHex: '#EA580C',
  },
] as const;

export const ANNOTATION_COLOR_MAP: Record<AnnotationColorId, IAnnotationColorDefinition> = {
  yellow: ANNOTATION_COLORS[0] as IAnnotationColorDefinition,
  green: ANNOTATION_COLORS[1] as IAnnotationColorDefinition,
  blue: ANNOTATION_COLORS[2] as IAnnotationColorDefinition,
  pink: ANNOTATION_COLORS[3] as IAnnotationColorDefinition,
  orange: ANNOTATION_COLORS[4] as IAnnotationColorDefinition,
};
