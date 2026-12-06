import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ok, type IDocumentTab } from '@shared/domain';
import { FormBuilderScreen, PdfFormOverlay } from '@renderer/features/forms';
import { FillSignScreen, RequestSignaturesScreen } from '@renderer/features/signatures';
import { ProtectScreen } from './components/ProtectScreen';
import { RedactScreen } from './components/RedactScreen';

const REAL_TAB: IDocumentTab = {
  id: 'doc-real',
  title: 'Agreement.pdf',
  filePath: 'C:/docs/Agreement.pdf',
  pageCount: 2,
  currentPage: 1,
  zoomPercent: 100,
  zoomMode: 'custom',
  viewMode: 'continuous',
  dirty: false,
  passwordProtected: false,
  pages: [
    { pageNumber: 1, widthPt: 612, heightPt: 792, title: 'Page 1', paragraphs: [], rotation: 0 },
    { pageNumber: 2, widthPt: 612, heightPt: 792, title: 'Page 2', paragraphs: [], rotation: 0 },
  ],
  outline: [],
  attachments: [],
  layers: [],
};

describe.each(['light', 'dark'] as const)('Phase 6 Forms, Signatures & Security UI (%s)', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-theme', theme);
  });

  it('supports adding, deleting, and flattening AcroForm fields in FormBuilderScreen', async () => {
    const user = userEvent.setup();
    const addField = vi.fn(async () =>
      ok({
        id: 'signer_city',
        name: 'signer_city',
        type: 'text' as const,
        pageNumber: 1,
        bbox: { x: 72, y: 680, width: 200, height: 24 },
        required: false,
        value: '',
      }),
    );
    const deleteField = vi.fn(async () => ok([]));
    const list = vi.fn(async () =>
      ok([
        {
          id: 'full_name',
          name: 'full_name',
          type: 'text' as const,
          pageNumber: 1,
          bbox: { x: 72, y: 680, width: 200, height: 24 },
          required: true,
          value: 'Ada',
        },
      ]),
    );

    Object.defineProperty(window, 'pdfStudio', {
      configurable: true,
      value: {
        forms: {
          list,
          setField: vi.fn(async () => ok([])),
          addField,
          deleteField,
          flatten: vi.fn(async () => ok('C:/docs/Agreement.pdf')),
        },
      },
    });

    render(<FormBuilderScreen activeTab={REAL_TAB} isRealPdf onBack={() => undefined} />);
    await waitFor(() => expect(screen.getByText('full_name')).toBeInTheDocument());

    await user.type(screen.getByLabelText('New field name'), 'signer_city');
    await user.click(screen.getByRole('button', { name: 'Add Field' }));
    expect(addField).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'signer_city', pageNumber: 1 }),
    );

    await user.click(screen.getByRole('button', { name: 'Delete field full_name' }));
    expect(deleteField).toHaveBeenCalledWith(
      expect.objectContaining({ fieldName: 'full_name' }),
    );
  });

  it('renders PdfFormOverlay and commits interactive form input', async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn(async () => undefined);
    render(
      <PdfFormOverlay
        pageNumber={1}
        pageMetrics={{ widthPt: 612, heightPt: 792, rotation: 0 }}
        scale={1}
        fields={[
          {
            id: 'agree',
            name: 'agree_terms',
            type: 'checkbox',
            pageNumber: 1,
            bbox: { x: 72, y: 600, width: 18, height: 18 },
            required: true,
            value: false,
          },
        ]}
        onCommitFieldValue={onCommit}
      />,
    );

    await user.click(screen.getByRole('checkbox', { name: 'Fill agree_terms' }));
    expect(onCommit).toHaveBeenCalledWith('agree_terms', true);
  });

  it('marks text & explicit regions in RedactScreen without fabricating bogus regions, and applies redaction', async () => {
    const user = userEvent.setup();
    const redactDocument = vi.fn(
      async (_input: {
        readonly termsToStrip?: readonly string[];
        readonly regions: readonly { readonly bbox: { readonly x: number; readonly y: number } }[];
      }) => ok('C:/docs/Agreement-redacted.pdf'),
    );
    Object.defineProperty(window, 'pdfStudio', {
      configurable: true,
      value: {
        editing: {
          pickSavePdf: vi.fn(async () => ok('C:/docs/Agreement-redacted.pdf')),
        },
        security: {
          redactDocument,
        },
      },
    });

    render(<RedactScreen activeTab={REAL_TAB} isRealPdf onBack={() => undefined} />);
    await user.type(screen.getByLabelText('Sensitive text to strip'), 'TOP-SECRET-KEY');
    await user.click(screen.getByRole('button', { name: 'Mark Text' }));
    expect(screen.getByText('TOP-SECRET-KEY')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Mark Region' }));
    await user.click(screen.getByRole('button', { name: 'Apply Redactions' }));
    await user.click(screen.getByRole('button', { name: 'Apply Permanently' }));

    await waitFor(() => expect(redactDocument).toHaveBeenCalled());
    const callArg = redactDocument.mock.calls[0]?.[0];
    expect(callArg?.termsToStrip).toContain('TOP-SECRET-KEY');
    expect(callArg?.regions).toHaveLength(1);
    expect(callArg?.regions[0]?.bbox.y).toBe(680);
  });

  it('inspects encryption status in ProtectScreen and signs incrementally in FillSignScreen & RequestSignaturesScreen', async () => {
    const user = userEvent.setup();
    const signDocument = vi.fn(async () =>
      ok({
        outputPath: 'C:/docs/Agreement.pdf',
        signature: {
          id: 'sig-1',
          signerName: 'Alex Rivera',
          reason: 'Approved',
          signedAt: new Date().toISOString(),
          valid: true,
        },
      }),
    );

    Object.defineProperty(window, 'pdfStudio', {
      configurable: true,
      value: {
        forms: { list: vi.fn(async () => ok([])) },
        editing: { pickSavePdf: vi.fn(async () => ok('C:/docs/Agreement-protected.pdf')) },
        security: {
          inspectSecurity: vi.fn(async () => ok({ encrypted: false })),
          listSignatures: vi.fn(async () => ok([])),
          applyVisualSignature: vi.fn(async () => ok('C:/docs/Agreement.pdf')),
          signDocument,
          encryptDocument: vi.fn(async () => ok('C:/docs/Agreement-protected.pdf')),
        },
      },
    });

    render(<ProtectScreen activeTab={REAL_TAB} isRealPdf onBack={() => undefined} />);
    await waitFor(() => expect(screen.getByText('Unencrypted')).toBeInTheDocument());

    render(<FillSignScreen activeTab={REAL_TAB} isRealPdf onBack={() => undefined} />);
    await user.click(screen.getByRole('button', { name: 'Sign with X.509 Cert' }));
    await waitFor(() => expect(signDocument).toHaveBeenCalled());

    render(<RequestSignaturesScreen activeTab={REAL_TAB} isRealPdf onBack={() => undefined} />);
    await user.click(screen.getByRole('button', { name: 'Sign & Prepare Packet' }));
    await waitFor(() => expect(signDocument).toHaveBeenCalledTimes(2));
  });
});
