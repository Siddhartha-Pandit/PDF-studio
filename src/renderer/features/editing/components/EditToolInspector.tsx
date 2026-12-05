import { useEffect, useState } from 'react';
import {
  Badge,
  Button,
  Divider,
  Input,
  PropertyRow,
  Select,
  Slider,
  Switch,
  Textarea,
} from '@renderer/design-system';
import type { ISelectedEditTarget } from '../store';

export interface IEditToolInspectorProps {
  readonly activeToolId: string;
  readonly selectedTarget: ISelectedEditTarget | null;
  readonly currentPage: number;
  readonly hasRealPdf: boolean;
  readonly busy: boolean;
  readonly onApplyTextEdit: (params: {
    readonly text: string;
    readonly fontFamily: string;
    readonly fontSizePt: number;
    readonly boxWidthPt: number;
    readonly coverOriginal: boolean;
  }) => void;
  readonly onApplyImage: (opacity: number) => void;
  readonly onApplyLink: (params: { readonly url?: string; readonly page?: number }) => void;
  readonly onApplyHeaderFooter: (params: {
    readonly headerLeft: string;
    readonly headerRight: string;
    readonly footerCenter: string;
  }) => void;
  readonly onApplyWatermark: (params: {
    readonly text: string;
    readonly opacity: number;
    readonly rotationDeg: number;
    readonly pageRange: string;
  }) => void;
  readonly onApplyBackground: (params: {
    readonly colorHex: string;
    readonly opacity: number;
    readonly pageRange: string;
  }) => void;
  readonly onApplyCrop: (params: {
    readonly marginPt: number;
    readonly applyToAll: boolean;
  }) => void;
}

export function EditToolInspector({
  activeToolId,
  selectedTarget,
  currentPage,
  hasRealPdf,
  busy,
  onApplyTextEdit,
  onApplyImage,
  onApplyLink,
  onApplyHeaderFooter,
  onApplyWatermark,
  onApplyBackground,
  onApplyCrop,
}: IEditToolInspectorProps): JSX.Element {
  const [textDraft, setTextDraft] = useState(selectedTarget?.text ?? '');
  const [fontFamily, setFontFamily] = useState(selectedTarget?.fontName ?? 'Helvetica');
  const [fontSize, setFontSize] = useState(String(selectedTarget?.fontSizePt ?? 12));
  const [boxWidth, setBoxWidth] = useState(String(Math.round(selectedTarget?.bbox.width ?? 240)));

  const [watermarkText, setWatermarkText] = useState('CONFIDENTIAL');
  const [opacity, setOpacity] = useState([25]);
  const [rotationDeg, setRotationDeg] = useState('-45');
  const [pageRange, setPageRange] = useState('');

  const [headerLeft, setHeaderLeft] = useState('PDF Studio');
  const [headerRight, setHeaderRight] = useState('{date}');
  const [footerCenter, setFooterCenter] = useState('Page {page} of {total}');

  const [bgColor, setBgColor] = useState('#FFF8EC');
  const [linkUrl, setLinkUrl] = useState('https://example.com');
  const [linkPage, setLinkPage] = useState('');
  const [cropMargin, setCropMargin] = useState('36');
  const [cropAll, setCropAll] = useState(false);

  useEffect(() => {
    if (selectedTarget) {
      setTextDraft(selectedTarget.text);
      if (selectedTarget.fontName) setFontFamily(selectedTarget.fontName);
      if (selectedTarget.fontSizePt) setFontSize(String(selectedTarget.fontSizePt));
      setBoxWidth(String(Math.round(selectedTarget.bbox.width)));
    }
  }, [selectedTarget]);

  if (!hasRealPdf) {
    return (
      <div className="rounded-control border border-default bg-surface p-2.5 text-xs text-muted">
        Open a real PDF from disk (Ctrl+O) to write edits directly to the file.
      </div>
    );
  }

  if (activeToolId === 'edit.text' || activeToolId === 'edit.addText') {
    const isAdd = activeToolId === 'edit.addText';
    return (
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-primary">
            {isAdd ? 'Add Text Block' : 'Edit Text (Font Match + Reflow)'}
          </span>
          <Badge variant="neutral">p.{selectedTarget?.pageNumber ?? currentPage}</Badge>
        </div>
        <p className="text-xs text-muted">
          Click on the page to target a location{isAdd ? '' : ' or existing text span'}.
        </p>
        <Textarea
          size="sm"
          aria-label="Text block content"
          value={textDraft}
          onChange={(e) => setTextDraft(e.target.value)}
          placeholder="Enter replacement or new text..."
        />
        <PropertyRow
          label="Font Match"
          control={
            <Select value={fontFamily} onValueChange={setFontFamily}>
              <Select.Trigger aria-label="Matched Font" size="sm" className="w-32">
                <Select.Value />
              </Select.Trigger>
              <Select.Content>
                <Select.Item value="Helvetica">Sans (Helvetica)</Select.Item>
                <Select.Item value="Helvetica-Bold">Sans Bold</Select.Item>
                <Select.Item value="Times">Serif (Times)</Select.Item>
                <Select.Item value="Courier">Mono (Courier)</Select.Item>
              </Select.Content>
            </Select>
          }
        />
        <PropertyRow
          label="Size (pt)"
          control={
            <Input
              size="sm"
              aria-label="Edit font size"
              className="w-20 text-right"
              value={fontSize}
              onChange={(e) => setFontSize(e.target.value)}
            />
          }
        />
        <PropertyRow
          label="Reflow Width (pt)"
          control={
            <Input
              size="sm"
              aria-label="Reflow width"
              className="w-20 text-right"
              value={boxWidth}
              onChange={(e) => setBoxWidth(e.target.value)}
            />
          }
        />
        <Button
          size="sm"
          variant="primary"
          disabled={busy || !textDraft.trim()}
          className="w-full"
          onClick={() =>
            onApplyTextEdit({
              text: textDraft,
              fontFamily,
              fontSizePt: Number.parseFloat(fontSize) || 12,
              boxWidthPt: Number.parseFloat(boxWidth) || 240,
              coverOriginal: !isAdd,
            })
          }
        >
          {isAdd ? 'Insert Text into PDF' : 'Apply Text Reflow'}
        </Button>
      </div>
    );
  }

  if (activeToolId === 'edit.addImage' || activeToolId === 'edit.image') {
    return (
      <div className="space-y-2.5">
        <span className="text-xs font-semibold text-primary">Insert / Place Image</span>
        <p className="text-xs text-muted">
          Drag a box on the page (or use default bounds), then pick a PNG/JPEG file.
        </p>
        <PropertyRow
          label={`Opacity (${opacity[0] ?? 100}%)`}
          control={
            <Slider
              value={opacity}
              onValueChange={setOpacity}
              min={10}
              max={100}
              thumbLabel="Image opacity"
              className="w-28"
            />
          }
        />
        <Button
          size="sm"
          variant="primary"
          disabled={busy}
          className="w-full"
          onClick={() => onApplyImage((opacity[0] ?? 100) / 100)}
        >
          Pick Image &amp; Insert
        </Button>
      </div>
    );
  }

  if (activeToolId === 'edit.link') {
    return (
      <div className="space-y-2.5">
        <span className="text-xs font-semibold text-primary">Add PDF Link</span>
        <p className="text-xs text-muted">Drag link bounds on the page, then set URL or page.</p>
        <Input
          size="sm"
          aria-label="Link URL"
          placeholder="https://..."
          value={linkUrl}
          onChange={(e) => setLinkUrl(e.target.value)}
        />
        <Input
          size="sm"
          aria-label="Target page number"
          placeholder="Or internal page # (optional)"
          value={linkPage}
          onChange={(e) => setLinkPage(e.target.value)}
        />
        <Button
          size="sm"
          variant="primary"
          disabled={busy}
          className="w-full"
          onClick={() => {
            const parsedPage = Number.parseInt(linkPage, 10);
            onApplyLink({
              url: !Number.isNaN(parsedPage) && parsedPage > 0 ? undefined : linkUrl.trim(),
              page: !Number.isNaN(parsedPage) && parsedPage > 0 ? parsedPage : undefined,
            });
          }}
        >
          Create PDF Link
        </Button>
      </div>
    );
  }

  if (activeToolId === 'edit.headerFooter') {
    return (
      <div className="space-y-2.5">
        <span className="text-xs font-semibold text-primary">Header &amp; Footer</span>
        <Input
          size="sm"
          aria-label="Header left"
          placeholder="Header left"
          value={headerLeft}
          onChange={(e) => setHeaderLeft(e.target.value)}
        />
        <Input
          size="sm"
          aria-label="Header right"
          placeholder="Header right ({date})"
          value={headerRight}
          onChange={(e) => setHeaderRight(e.target.value)}
        />
        <Input
          size="sm"
          aria-label="Footer center"
          placeholder="Footer center ({page} / {total})"
          value={footerCenter}
          onChange={(e) => setFooterCenter(e.target.value)}
        />
        <Button
          size="sm"
          variant="primary"
          disabled={busy}
          className="w-full"
          onClick={() =>
            onApplyHeaderFooter({ headerLeft, headerRight, footerCenter })
          }
        >
          Apply Header / Footer
        </Button>
      </div>
    );
  }

  if (activeToolId === 'edit.watermark') {
    return (
      <div className="space-y-2.5">
        <span className="text-xs font-semibold text-primary">Watermark</span>
        <Input
          size="sm"
          aria-label="Watermark text"
          value={watermarkText}
          onChange={(e) => setWatermarkText(e.target.value)}
        />
        <PropertyRow
          label={`Opacity (${opacity[0] ?? 25}%)`}
          control={
            <Slider
              value={opacity}
              onValueChange={setOpacity}
              min={5}
              max={100}
              thumbLabel="Watermark opacity"
              className="w-28"
            />
          }
        />
        <PropertyRow
          label="Angle (deg)"
          control={
            <Input
              size="sm"
              aria-label="Watermark angle"
              className="w-20 text-right"
              value={rotationDeg}
              onChange={(e) => setRotationDeg(e.target.value)}
            />
          }
        />
        <Input
          size="sm"
          aria-label="Page range"
          placeholder="Pages (blank = all, e.g. 1-3)"
          value={pageRange}
          onChange={(e) => setPageRange(e.target.value)}
        />
        <Button
          size="sm"
          variant="primary"
          disabled={busy || !watermarkText.trim()}
          className="w-full"
          onClick={() =>
            onApplyWatermark({
              text: watermarkText.trim(),
              opacity: (opacity[0] ?? 25) / 100,
              rotationDeg: Number.parseFloat(rotationDeg) || -45,
              pageRange,
            })
          }
        >
          Apply Watermark
        </Button>
      </div>
    );
  }

  if (activeToolId === 'edit.background') {
    return (
      <div className="space-y-2.5">
        <span className="text-xs font-semibold text-primary">Page Background</span>
        <Select value={bgColor} onValueChange={setBgColor}>
          <Select.Trigger aria-label="Background tint" size="sm">
            <Select.Value />
          </Select.Trigger>
          <Select.Content>
            <Select.Item value="#FFF8EC">Warm Ivory (#FFF8EC)</Select.Item>
            <Select.Item value="#F0F7FF">Soft Blue (#F0F7FF)</Select.Item>
            <Select.Item value="#F2FBF4">Mint Paper (#F2FBF4)</Select.Item>
            <Select.Item value="#F5F5F5">Light Gray (#F5F5F5)</Select.Item>
          </Select.Content>
        </Select>
        <PropertyRow
          label={`Strength (${opacity[0] ?? 40}%)`}
          control={
            <Slider
              value={opacity}
              onValueChange={setOpacity}
              min={10}
              max={100}
              thumbLabel="Background opacity"
              className="w-28"
            />
          }
        />
        <Button
          size="sm"
          variant="primary"
          disabled={busy}
          className="w-full"
          onClick={() =>
            onApplyBackground({
              colorHex: bgColor,
              opacity: (opacity[0] ?? 40) / 100,
              pageRange,
            })
          }
        >
          Apply Background
        </Button>
      </div>
    );
  }

  if (activeToolId === 'edit.crop') {
    return (
      <div className="space-y-2.5">
        <span className="text-xs font-semibold text-primary">Crop Pages</span>
        <p className="text-xs text-muted">
          Drag a crop box on the page or specify uniform inset margin (pt).
        </p>
        <PropertyRow
          label="Margin Inset (pt)"
          control={
            <Input
              size="sm"
              aria-label="Crop margin"
              className="w-20 text-right"
              value={cropMargin}
              onChange={(e) => setCropMargin(e.target.value)}
            />
          }
        />
        <PropertyRow
          label="Apply to all pages"
          control={
            <Switch
              size="sm"
              checked={cropAll}
              aria-label="Apply crop to all pages"
              onCheckedChange={setCropAll}
            />
          }
        />
        <Divider />
        <Button
          size="sm"
          variant="primary"
          disabled={busy}
          className="w-full"
          onClick={() =>
            onApplyCrop({
              marginPt: Number.parseFloat(cropMargin) || 36,
              applyToAll: cropAll,
            })
          }
        >
          Apply Crop Box
        </Button>
      </div>
    );
  }

  return (
    <p className="text-xs text-muted">
      Select an Edit tool from the toolbar to modify document content.
    </p>
  );
}
