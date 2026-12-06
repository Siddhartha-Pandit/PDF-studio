import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ok, ToolRegistry, type IDocumentTab } from '@shared/domain';
import { AccessibilityScreen } from '@renderer/features/accessibility';
import { ActionWizardScreen } from '@renderer/features/automation';
import { calibratedMeasureTool, MeasureScreen } from '@renderer/features/measure';
import { PrintProductionScreen } from '@renderer/features/print';
import { PreflightScreen } from './index';

const REAL_TAB: IDocumentTab = {
  id: 'doc-real',
  title: 'Brochure.pdf',
  filePath: 'C:/docs/Brochure.pdf',
  pageCount: 2,
  currentPage: 1,
  zoomPercent: 100,
  zoomMode: 'custom',
  viewMode: 'continuous',
  dirty: false,
  passwordProtected: false,
  pages: [
    { pageNumber: 1, widthPt: 612, heightPt: 792, title: 'Cover', paragraphs: [], rotation: 0 },
  ],
  outline: [],
  attachments: [],
  layers: [],
};

describe.each(['light', 'dark'] as const)('Phase 9 Pro Tools UI (%s)', (theme) => {
  beforeEach(() => {
    document.documentElement.setAttribute('data-theme', theme);
  });

  it('computes calibrated distance, perimeter, and area and updates MeasureScreen', async () => {
    const cal = { pdfPoints: 72, realUnits: 10, unitLabel: 'ft' as const };
    expect(calibratedMeasureTool.measureDistance({ x: 0, y: 0 }, { x: 144, y: 0 }, cal)).toBe(20);
    expect(
      calibratedMeasureTool.measureArea(
        [
          { x: 0, y: 0 },
          { x: 72, y: 0 },
          { x: 72, y: 72 },
          { x: 0, y: 72 },
        ],
        cal,
      ),
    ).toBe(100);

    render(<MeasureScreen onBack={() => undefined} />);
    expect(screen.getByText(/Distance: 20 ft/i)).toBeInTheDocument();
  });

  it('validates & auto-fixes Preflight, audits Accessibility, exports Press PDF, and runs Action Wizard', async () => {
    const user = userEvent.setup();
    const preflightAutoFix = vi.fn(async () =>
      ok({
        report: { standard: 'pdfa-2b' as const, compliant: true, issues: [] },
        outputPath: 'C:/docs/Brochure.pdf',
      }),
    );
    const auditAccessibility = vi.fn(async () =>
      ok({
        tagged: true,
        language: 'en-US',
        hasTitle: true,
        imageCount: 0,
        missingAltCount: 0,
        readingOrder: ['p.1: Title'],
        issues: [{ id: 'a1', label: 'Tagged PDF Structure', description: 'OK', status: 'done' as const }],
      }),
    );
    const exportPressPdf = vi.fn(async () => ok('C:/docs/Brochure-press.pdf'));
    const runAutomation = vi.fn(async () =>
      ok({
        outputPath: 'C:/docs/Brochure-action.pdf',
        executedSteps: [
          { stepId: 'pro.preflight', label: 'Preflight (PDF/A-2b)', ok: true, message: 'Completed' },
        ],
      }),
    );

    Object.defineProperty(window, 'pdfStudio', {
      configurable: true,
      value: {
        editing: {
          pickSavePdf: vi.fn(async () => ok('C:/docs/Brochure-out.pdf')),
        },
        pro: {
          preflightValidate: vi.fn(async () =>
            ok({ standard: 'pdfa-2b' as const, compliant: true, issues: [] }),
          ),
          preflightAutoFix,
          auditAccessibility,
          fixAccessibility: vi.fn(async () => ok('C:/docs/Brochure.pdf')),
          inspectPrint: vi.fn(async () =>
            ok({
              pageCount: 2,
              trimWidthIn: 8.5,
              trimHeightIn: 11,
              bleedIn: 0.125,
              hasTrimBox: true,
              hasBleedBox: true,
              colorSpaces: ['DeviceCMYK'],
              hasOverprint: true,
            }),
          ),
          exportPressPdf,
          runAutomation,
        },
      },
    });

    render(<PreflightScreen activeTab={REAL_TAB} isRealPdf onBack={() => undefined} />);
    await user.click(screen.getByRole('button', { name: 'Analyze & Fix' }));
    await waitFor(() => expect(preflightAutoFix).toHaveBeenCalled());
    expect(screen.getByText('Compliant')).toBeInTheDocument();

    render(<AccessibilityScreen activeTab={REAL_TAB} isRealPdf onBack={() => undefined} />);
    await user.click(screen.getByRole('button', { name: 'Run Full Check' }));
    await waitFor(() => expect(auditAccessibility).toHaveBeenCalled());

    render(<PrintProductionScreen activeTab={REAL_TAB} isRealPdf onBack={() => undefined} />);
    await user.click(screen.getByRole('button', { name: 'Export Press PDF' }));
    await waitFor(() => expect(exportPressPdf).toHaveBeenCalled());

    const registry = new ToolRegistry();
    registry.register({
      id: 'pro.preflight',
      label: 'Preflight',
      icon: 'FileCheck',
      category: 'pro',
      mode: 'both',
      description: 'Validate compliance',
      run: () => undefined,
    });
    render(<ActionWizardScreen registry={registry} activeTab={REAL_TAB} isRealPdf onBack={() => undefined} />);
    await user.click(screen.getByRole('button', { name: 'Run Action' }));
    await waitFor(() => expect(runAutomation).toHaveBeenCalled());
  });
});
