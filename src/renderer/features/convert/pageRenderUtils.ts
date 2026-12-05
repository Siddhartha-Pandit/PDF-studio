import type { OcrPageImagePayload } from '@shared/contracts';
import type { IDocumentTab } from '@shared/domain';
import { pdfjsEngine } from '@renderer/features/viewer';

export async function renderTabPagesToPng(
  tab: IDocumentTab,
  scale: number,
): Promise<OcrPageImagePayload[]> {
  const results: OcrPageImagePayload[] = [];
  for (const page of tab.pages) {
    const canvas = document.createElement('canvas');
    const rendered = await pdfjsEngine.renderPageToCanvas(tab.id, page.pageNumber, scale, canvas);
    if (!rendered.ok) continue;

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/png'),
    );
    if (!blob) continue;

    const buf = await blob.arrayBuffer();
    results.push({
      pageNumber: page.pageNumber,
      pngBytes: new Uint8Array(buf),
      widthPt: page.widthPt,
      heightPt: page.heightPt,
    });
  }
  return results;
}
