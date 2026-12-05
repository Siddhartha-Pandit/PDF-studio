import {
  err,
  ok,
  type IAppError,
  type IDocumentCatalogItem,
  type IDocumentService,
  type IDocumentTab,
  type ISearchHit,
  type Result,
} from '@shared/domain';

const MOCK_TABS: readonly IDocumentTab[] = [
  {
    id: 'doc-architecture',
    title: 'PDF_Studio_Spec_2026.pdf',
    filePath: 'C:/Documents/PDF_Studio_Spec_2026.pdf',
    pageCount: 6,
    currentPage: 1,
    zoomPercent: 100,
    zoomMode: 'fit-width',
    viewMode: 'continuous',
    dirty: false,
    pages: [
      {
        pageNumber: 1,
        widthPt: 612,
        heightPt: 792,
        title: '1. Executive Architecture Overview',
        rotation: 0,
        paragraphs: [
          'PDF Studio separates Read mode and Edit mode at the domain core so accidental mutations are prevented during review.',
          'Every annotation and content mutation flows through undoable ICommand instances backed by atomic file saves.',
          'Select any text in this mock PDF page to preview the floating Read-mode selection toolbar with highlights, notes, dictionary lookup, translation, and Ask AI.',
        ],
      },
      {
        pageNumber: 2,
        widthPt: 612,
        heightPt: 792,
        title: '2. Rendering & Worker Isolation',
        rotation: 0,
        paragraphs: [
          'Heavy rendering, OCR, office conversion, and local AI embedding pipelines execute inside Electron utilityProcess workers.',
          'Visible pages and a +/- 2 page window stay prioritized in an LRU tile cache for sub-2-second first-page display.',
        ],
      },
      {
        pageNumber: 3,
        widthPt: 612,
        heightPt: 792,
        title: '3. Security, Redaction & Signatures',
        rotation: 0,
        paragraphs: [
          'True redaction removes underlying glyph streams, vector paths, and metadata rather than placing an opaque rectangle over text.',
          'Digital certificate signatures append incremental updates so existing signature byte ranges remain verifiable.',
        ],
      },
      {
        pageNumber: 4,
        widthPt: 612,
        heightPt: 792,
        title: '4. Accessibility & PDF/UA Tagging',
        rotation: 0,
        paragraphs: [
          'Tagged PDF structures define logical reading order, alternative figure descriptions, and table header associations.',
        ],
      },
      {
        pageNumber: 5,
        widthPt: 612,
        heightPt: 792,
        title: '5. Print Production & Preflight',
        rotation: 0,
        paragraphs: [
          'Preflight profiles validate PDF/A archival compliance, PDF/X CMYK separations, bleed boxes, and embedded font subsets.',
        ],
      },
      {
        pageNumber: 6,
        widthPt: 612,
        heightPt: 792,
        title: '6. Extensibility & Plugin Sandbox',
        rotation: 0,
        paragraphs: [
          'Plugins declare scoped permissions in a manifest and register tools, sidebar panels, exporters, or Action Wizard steps.',
        ],
      },
    ],
    outline: [
      { id: 'out-1', title: '1. Executive Architecture Overview', pageNumber: 1 },
      { id: 'out-2', title: '2. Rendering & Worker Isolation', pageNumber: 2 },
      { id: 'out-3', title: '3. Security, Redaction & Signatures', pageNumber: 3 },
      { id: 'out-4', title: '4. Accessibility & PDF/UA Tagging', pageNumber: 4 },
      { id: 'out-5', title: '5. Print Production & Preflight', pageNumber: 5 },
      { id: 'out-6', title: '6. Extensibility & Plugin Sandbox', pageNumber: 6 },
    ],
    attachments: [
      {
        id: 'att-1',
        name: 'architecture-metrics.csv',
        sizeLabel: '42 KB',
        mimeType: 'text/csv',
      },
      {
        id: 'att-2',
        name: 'icc-coated-profile.icc',
        sizeLabel: '518 KB',
        mimeType: 'application/vnd.iccprofile',
      },
    ],
    layers: [
      { id: 'layer-text', name: 'Document Body', visible: true },
      { id: 'layer-grid', name: 'Baseline Grid', visible: false },
      { id: 'layer-watermark', name: 'Confidential Watermark', visible: true },
    ],
  },
  {
    id: 'doc-contract',
    title: 'Vendor_Agreement_v3.pdf',
    filePath: 'C:/Documents/Vendor_Agreement_v3.pdf',
    pageCount: 3,
    currentPage: 1,
    zoomPercent: 100,
    zoomMode: 'fit-page',
    viewMode: 'single',
    dirty: false,
    pages: [
      {
        pageNumber: 1,
        widthPt: 612,
        heightPt: 792,
        title: 'Master Services Agreement',
        rotation: 0,
        paragraphs: [
          'This Master Services Agreement governs software licensing, confidentiality, and signature deliverables between parties.',
          'Section 4.2 requires cryptographic timestamping and incremental PDF preservation for all executed exhibits.',
        ],
      },
      {
        pageNumber: 2,
        widthPt: 612,
        heightPt: 792,
        title: 'Schedule A — Deliverables',
        rotation: 0,
        paragraphs: [
          'Milestone deliveries include cross-platform desktop installers, accessibility audit logs, and preflight certification.',
        ],
      },
      {
        pageNumber: 3,
        widthPt: 612,
        heightPt: 792,
        title: 'Execution & Signatures',
        rotation: 0,
        paragraphs: ['Authorized representatives sign below using X.509 certificates.'],
      },
    ],
    outline: [
      { id: 'c-1', title: 'Master Services Agreement', pageNumber: 1 },
      { id: 'c-2', title: 'Schedule A — Deliverables', pageNumber: 2 },
      { id: 'c-3', title: 'Execution & Signatures', pageNumber: 3 },
    ],
    attachments: [],
    layers: [{ id: 'layer-body', name: 'Agreement Layer', visible: true }],
  },
];

const MOCK_LIBRARY: readonly IDocumentCatalogItem[] = [
  {
    id: 'doc-architecture',
    title: 'PDF_Studio_Spec_2026.pdf',
    filePath: 'C:/Documents/PDF_Studio_Spec_2026.pdf',
    pageCount: 6,
    updatedAt: 'Today, 11:20 AM',
    tags: ['Architecture', 'Spec'],
    sizeLabel: '2.4 MB',
  },
  {
    id: 'doc-contract',
    title: 'Vendor_Agreement_v3.pdf',
    filePath: 'C:/Documents/Vendor_Agreement_v3.pdf',
    pageCount: 3,
    updatedAt: 'Yesterday',
    tags: ['Legal', 'Signed'],
    sizeLabel: '840 KB',
  },
  {
    id: 'doc-research',
    title: 'Linear_Algebra_Notes.pdf',
    filePath: 'C:/Documents/Linear_Algebra_Notes.pdf',
    pageCount: 48,
    updatedAt: 'Dec 2, 2026',
    tags: ['Study', 'Flashcards'],
    sizeLabel: '6.1 MB',
  },
];

export class MockDocumentService implements IDocumentService {
  public getInitialTabs(): readonly IDocumentTab[] {
    return MOCK_TABS;
  }

  public async getLibrary(): Promise<Result<readonly IDocumentCatalogItem[], IAppError>> {
    return ok(MOCK_LIBRARY);
  }

  public async openDocument(id: string): Promise<Result<IDocumentTab, IAppError>> {
    const found = MOCK_TABS.find((item) => item.id === id);
    if (found) {
      return ok(found);
    }
    const catalog = MOCK_LIBRARY.find((item) => item.id === id);
    if (!catalog) {
      return err({ code: 'DOC_NOT_FOUND', message: `Document ${id} was not found.` });
    }
    return ok({
      id: catalog.id,
      title: catalog.title,
      filePath: catalog.filePath,
      pageCount: catalog.pageCount,
      currentPage: 1,
      zoomPercent: 100,
      zoomMode: 'fit-width',
      viewMode: 'continuous',
      dirty: false,
      pages: [
        {
          pageNumber: 1,
          widthPt: 612,
          heightPt: 792,
          title: catalog.title,
          rotation: 0,
          paragraphs: [
            'Mock preview content loaded for library item.',
            'Open a real PDF from disk via File -> Open (Ctrl+O) or drag-and-drop.',
          ],
        },
      ],
      outline: [{ id: 'lib-1', title: catalog.title, pageNumber: 1 }],
      attachments: [],
      layers: [{ id: 'lib-layer', name: 'Default', visible: true }],
    });
  }

  public searchDocument(doc: IDocumentTab, query: string): readonly ISearchHit[] {
    const trimmed = query.trim().toLowerCase();
    if (!trimmed) {
      return [];
    }
    const hits: ISearchHit[] = [];
    for (const page of doc.pages) {
      for (let idx = 0; idx < page.paragraphs.length; idx += 1) {
        const para = page.paragraphs[idx];
        if (para && para.toLowerCase().includes(trimmed)) {
          hits.push({
            id: `${doc.id}-p${page.pageNumber}-${idx}`,
            pageNumber: page.pageNumber,
            snippet: para,
          });
        }
      }
    }
    return hits;
  }
}

export const mockDocumentService = new MockDocumentService();
