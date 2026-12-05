import {
  GlobalWorkerOptions,
  InvalidPDFException,
  PDFDataRangeTransport,
  PasswordException,
  TextLayer,
  getDocument,
  type PDFDocumentLoadingTask,
  type PDFDocumentProxy,
  type PDFPageProxy,
  type RenderTask,
} from 'pdfjs-dist';
import workerSrcUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  err,
  ok,
  type IAppError,
  type IOutlineItem,
  type IPageMetrics,
  type IPageRenderer,
  type IRenderTileRequest,
  type IRenderedBitmap,
  type ISearchHit,
  type ITextExtractor,
  type ITextSpan,
  type Result,
} from '@shared/domain';

if (typeof window !== 'undefined') {
  GlobalWorkerOptions.workerSrc = workerSrcUrl;
}

const STREAM_THRESHOLD_BYTES = 10 * 1024 * 1024; // 10 MB
const STREAM_CHUNK_SIZE = 512 * 1024; // 512 KB
const MAX_CACHED_PAGES = 24;

class IpcRangeTransport extends PDFDataRangeTransport {
  private readonly filePath: string;

  public constructor(length: number, filePath: string) {
    super(length, null);
    this.filePath = filePath;
  }

  public override requestDataRange(begin: number, end: number): void {
    const length = Math.max(1, end - begin);
    const bridge = window.pdfStudio?.document;
    if (!bridge) {
      return;
    }
    void bridge.readRange(this.filePath, begin, length).then((res) => {
      if (res.ok) {
        this.onDataRange(begin, res.value);
      }
    });
  }
}

interface IPdfSession {
  readonly id: string;
  readonly loadingTask: PDFDocumentLoadingTask;
  readonly proxy: PDFDocumentProxy;
  readonly pageCache: Map<number, PDFPageProxy>;
  readonly textCache: Map<number, string>;
  readonly activeRenderTasks: Map<number, RenderTask>;
}

export interface IPdfOpenSource {
  readonly sessionId: string;
  readonly filePath?: string;
  readonly sizeBytes?: number;
  readonly bytes?: Uint8Array;
  readonly password?: string;
}

export interface IPdfOpenedMetadata {
  readonly sessionId: string;
  readonly pageCount: number;
  readonly defaultPageMetrics: IPageMetrics;
  readonly outline: readonly IOutlineItem[];
}

export class PdfjsEngine implements IPageRenderer, ITextExtractor {
  private readonly sessions = new Map<string, IPdfSession>();

  public async openSession(
    source: IPdfOpenSource,
  ): Promise<Result<IPdfOpenedMetadata, IAppError>> {
    this.closeSession(source.sessionId);

    try {
      let documentInput: Parameters<typeof getDocument>[0];

      if (source.bytes) {
        documentInput = {
          data: source.bytes,
          password: source.password,
          enableXfa: false,
        };
      } else if (
        source.filePath &&
        typeof source.sizeBytes === 'number' &&
        source.sizeBytes > STREAM_THRESHOLD_BYTES &&
        window.pdfStudio?.document
      ) {
        const transport = new IpcRangeTransport(source.sizeBytes, source.filePath);
        documentInput = {
          range: transport,
          rangeChunkSize: STREAM_CHUNK_SIZE,
          password: source.password,
          enableXfa: false,
        };
      } else if (source.filePath && window.pdfStudio?.document) {
        const bytesRes = await window.pdfStudio.document.readBytes(source.filePath);
        if (!bytesRes.ok) {
          return bytesRes;
        }
        documentInput = {
          data: bytesRes.value,
          password: source.password,
          enableXfa: false,
        };
      } else {
        return err({
          code: 'NO_PDF_SOURCE',
          message: 'No PDF bytes or file path provided.',
        });
      }

      const loadingTask = getDocument(documentInput);
      const proxy = await loadingTask.promise;

      const session: IPdfSession = {
        id: source.sessionId,
        loadingTask,
        proxy,
        pageCache: new Map(),
        textCache: new Map(),
        activeRenderTasks: new Map(),
      };
      this.sessions.set(source.sessionId, session);

      const firstPageMetricsRes = await this.getPageMetrics(source.sessionId, 1);
      const defaultPageMetrics: IPageMetrics = firstPageMetricsRes.ok
        ? firstPageMetricsRes.value
        : { pageNumber: 1, widthPt: 612, heightPt: 792, rotation: 0 };

      const outline = await this.extractOutline(proxy);

      return ok({
        sessionId: source.sessionId,
        pageCount: proxy.numPages,
        defaultPageMetrics,
        outline,
      });
    } catch (cause) {
      if (cause instanceof PasswordException) {
        const isWrongPassword = cause.code === 2;
        return err({
          code: isWrongPassword ? 'INVALID_PASSWORD' : 'PASSWORD_REQUIRED',
          message: isWrongPassword
            ? 'Incorrect password. Please try again.'
            : 'This PDF is password-protected.',
          cause,
        });
      }
      if (cause instanceof InvalidPDFException) {
        return err({
          code: 'CORRUPT_PDF',
          message: 'The PDF file appears invalid or corrupted.',
          cause,
        });
      }
      return err({
        code: 'PDF_OPEN_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to open PDF.',
        cause,
      });
    }
  }

  public closeSession(sessionId: string): void {
    const existing = this.sessions.get(sessionId);
    if (!existing) return;
    for (const task of existing.activeRenderTasks.values()) {
      task.cancel();
    }
    existing.activeRenderTasks.clear();
    existing.pageCache.clear();
    existing.textCache.clear();
    void existing.loadingTask.destroy();
    this.sessions.delete(sessionId);
  }

  public hasSession(sessionId: string): boolean {
    return this.sessions.has(sessionId);
  }

  public async getPageCount(documentId: string): Promise<Result<number, IAppError>> {
    const session = this.sessions.get(documentId);
    if (!session) {
      return err({ code: 'SESSION_NOT_FOUND', message: 'PDF session not loaded.' });
    }
    return ok(session.proxy.numPages);
  }

  public async getPageMetrics(
    documentId: string,
    pageNumber: number,
  ): Promise<Result<IPageMetrics, IAppError>> {
    const page = await this.getCachedPage(documentId, pageNumber);
    if (!page.ok) {
      return page;
    }
    const viewport = page.value.getViewport({ scale: 1 });
    const rawRotation = page.value.rotate % 360;
    const rotation =
      rawRotation === 90 || rawRotation === 180 || rawRotation === 270 ? rawRotation : 0;

    return ok({
      pageNumber,
      widthPt: viewport.width,
      heightPt: viewport.height,
      rotation,
    });
  }

  public async renderPageToCanvas(
    documentId: string,
    pageNumber: number,
    scale: number,
    canvas: HTMLCanvasElement,
    textLayerContainer?: HTMLElement | null,
  ): Promise<Result<void, IAppError>> {
    const session = this.sessions.get(documentId);
    if (!session) {
      return err({ code: 'SESSION_NOT_FOUND', message: 'PDF session not loaded.' });
    }

    const pageRes = await this.getCachedPage(documentId, pageNumber);
    if (!pageRes.ok) {
      return pageRes;
    }

    const previousTask = session.activeRenderTasks.get(pageNumber);
    if (previousTask) {
      previousTask.cancel();
      session.activeRenderTasks.delete(pageNumber);
    }

    const page = pageRes.value;
    const dpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1;
    const viewport = page.getViewport({ scale });
    const outputScale = Math.min(dpr, 2.5);

    canvas.width = Math.max(1, Math.floor(viewport.width * outputScale));
    canvas.height = Math.max(1, Math.floor(viewport.height * outputScale));
    canvas.style.width = `${Math.floor(viewport.width)}px`;
    canvas.style.height = `${Math.floor(viewport.height)}px`;

    const context = canvas.getContext('2d');
    if (!context) {
      return err({ code: 'CANVAS_CONTEXT_FAILED', message: '2D canvas context unavailable.' });
    }

    const renderTask = page.render({
      canvas,
      canvasContext: context,
      viewport,
      transform: outputScale !== 1 ? [outputScale, 0, 0, outputScale, 0, 0] : undefined,
    });
    session.activeRenderTasks.set(pageNumber, renderTask);

    try {
      await renderTask.promise;
      session.activeRenderTasks.delete(pageNumber);

      if (textLayerContainer) {
        textLayerContainer.replaceChildren();
        textLayerContainer.style.setProperty('--total-scale-factor', String(scale));
        const textContent = await page.getTextContent();
        const textLayer = new TextLayer({
          textContentSource: textContent,
          container: textLayerContainer,
          viewport,
        });
        await textLayer.render();
      }

      return ok(undefined);
    } catch (cause) {
      session.activeRenderTasks.delete(pageNumber);
      if (cause instanceof Error && cause.name === 'RenderingCancelledException') {
        return ok(undefined);
      }
      return err({
        code: 'PAGE_RENDER_FAILED',
        message: `Failed rendering page ${pageNumber}.`,
        cause,
      });
    }
  }

  public async renderPage(request: IRenderTileRequest): Promise<Result<IRenderedBitmap, IAppError>> {
    if (typeof document === 'undefined') {
      return err({ code: 'NO_DOM', message: 'Canvas rendering requires a DOM environment.' });
    }
    const canvas = document.createElement('canvas');
    const rendered = await this.renderPageToCanvas(
      request.documentId,
      request.pageNumber,
      request.scale,
      canvas,
    );
    if (!rendered.ok) {
      return rendered;
    }
    const ctx = canvas.getContext('2d');
    const imageData = ctx?.getImageData(0, 0, canvas.width, canvas.height);
    return ok({
      width: canvas.width,
      height: canvas.height,
      data: imageData ? new Uint8Array(imageData.data.buffer) : new Uint8Array(),
      format: 'rgba',
    });
  }

  public cancelRender(documentId: string, pageNumber?: number): void {
    const session = this.sessions.get(documentId);
    if (!session) return;
    if (typeof pageNumber === 'number') {
      session.activeRenderTasks.get(pageNumber)?.cancel();
      session.activeRenderTasks.delete(pageNumber);
      return;
    }
    for (const task of session.activeRenderTasks.values()) {
      task.cancel();
    }
    session.activeRenderTasks.clear();
  }

  public async extractPageText(
    documentId: string,
    pageNumber: number,
  ): Promise<Result<string, IAppError>> {
    const session = this.sessions.get(documentId);
    if (!session) {
      return err({ code: 'SESSION_NOT_FOUND', message: 'PDF session not loaded.' });
    }
    const cached = session.textCache.get(pageNumber);
    if (cached !== undefined) {
      return ok(cached);
    }

    const pageRes = await this.getCachedPage(documentId, pageNumber);
    if (!pageRes.ok) {
      return pageRes;
    }
    const content = await pageRes.value.getTextContent();
    const text = content.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    session.textCache.set(pageNumber, text);
    return ok(text);
  }

  public async extractTextSpans(
    documentId: string,
    pageNumber: number,
  ): Promise<Result<readonly ITextSpan[], IAppError>> {
    const pageRes = await this.getCachedPage(documentId, pageNumber);
    if (!pageRes.ok) {
      return pageRes;
    }
    const content = await pageRes.value.getTextContent();
    const spans: ITextSpan[] = [];
    for (const item of content.items) {
      if ('str' in item && item.str.trim().length > 0) {
        const [, , , , x = 0, y = 0] = item.transform;
        spans.push({
          text: item.str,
          bbox: {
            x,
            y,
            width: item.width,
            height: item.height,
          },
          fontName: item.fontName,
        });
      }
    }
    return ok(spans);
  }

  public async searchAllPages(
    documentId: string,
    query: string,
  ): Promise<readonly ISearchHit[]> {
    const session = this.sessions.get(documentId);
    const trimmed = query.trim().toLowerCase();
    if (!session || !trimmed) {
      return [];
    }

    const hits: ISearchHit[] = [];
    for (let pageNum = 1; pageNum <= session.proxy.numPages; pageNum += 1) {
      const textRes = await this.extractPageText(documentId, pageNum);
      if (!textRes.ok || !textRes.value) continue;
      const lower = textRes.value.toLowerCase();
      const matchIndex = lower.indexOf(trimmed);
      if (matchIndex !== -1) {
        const start = Math.max(0, matchIndex - 45);
        const end = Math.min(textRes.value.length, matchIndex + trimmed.length + 75);
        const prefix = start > 0 ? '...' : '';
        const suffix = end < textRes.value.length ? '...' : '';
        hits.push({
          id: `${documentId}-p${pageNum}-${matchIndex}`,
          pageNumber: pageNum,
          snippet: `${prefix}${textRes.value.slice(start, end)}${suffix}`,
        });
      }
    }
    return hits;
  }

  private async getCachedPage(
    documentId: string,
    pageNumber: number,
  ): Promise<Result<PDFPageProxy, IAppError>> {
    const session = this.sessions.get(documentId);
    if (!session) {
      return err({ code: 'SESSION_NOT_FOUND', message: 'PDF session not loaded.' });
    }
    const existing = session.pageCache.get(pageNumber);
    if (existing) {
      // Refresh LRU ordering
      session.pageCache.delete(pageNumber);
      session.pageCache.set(pageNumber, existing);
      return ok(existing);
    }

    try {
      const page = await session.proxy.getPage(pageNumber);
      session.pageCache.set(pageNumber, page);
      if (session.pageCache.size > MAX_CACHED_PAGES) {
        const oldestKey = session.pageCache.keys().next().value;
        if (typeof oldestKey === 'number') {
          session.pageCache.delete(oldestKey);
        }
      }
      return ok(page);
    } catch (cause) {
      return err({
        code: 'PAGE_LOAD_FAILED',
        message: `Failed loading page ${pageNumber}.`,
        cause,
      });
    }
  }

  private async extractOutline(proxy: PDFDocumentProxy): Promise<readonly IOutlineItem[]> {
    const rawOutline = await proxy.getOutline().catch(() => null);
    if (!rawOutline || rawOutline.length === 0) {
      return [];
    }

    const resolveNode = async (
      node: Awaited<ReturnType<PDFDocumentProxy['getOutline']>>[number],
      prefix: string,
    ): Promise<IOutlineItem> => {
      let pageNumber = 1;
      try {
        let dest = node.dest;
        if (typeof dest === 'string') {
          dest = await proxy.getDestination(dest);
        }
        if (Array.isArray(dest) && dest[0]) {
          const idx = await proxy.getPageIndex(dest[0]);
          pageNumber = idx + 1;
        }
      } catch {
        pageNumber = 1;
      }

      const children =
        node.items && node.items.length > 0
          ? await Promise.all(
              node.items.map((child, idx) => resolveNode(child, `${prefix}-${idx}`)),
            )
          : undefined;

      return {
        id: prefix,
        title: node.title || `Page ${pageNumber}`,
        pageNumber,
        children,
      };
    };

    return await Promise.all(
      rawOutline.map((item, idx) => resolveNode(item, `outline-${idx}`)),
    );
  }
}

export const pdfjsEngine = new PdfjsEngine();
