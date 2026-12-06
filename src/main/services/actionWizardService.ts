import { copyFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import type { RunAutomationInput } from '@shared/contracts';
import {
  ActionStepRegistry,
  err,
  ok,
  type IActionStep,
  type IActionStepContext,
  type IAppError,
  type Result,
} from '@shared/domain';
import type { ConvertExportService } from './convertExportService';
import type { OcrJobService } from './ocrService';
import type { PdfEditingService } from './pdfEditingService';
import type { PdfFormService } from './pdfFormService';
import type { PdfPreflightService } from './pdfPreflightService';
import type { PdfProToolsService } from './pdfProToolsService';
import type { PdfSecurityService } from './pdfSecurityService';

export interface IActionWizardDeps {
  readonly ocrJobService: OcrJobService;
  readonly convertExportService: ConvertExportService;
  readonly pdfEditingService: PdfEditingService;
  readonly pdfFormService: PdfFormService;
  readonly pdfSecurityService: PdfSecurityService;
  readonly pdfPreflightService: PdfPreflightService;
  readonly pdfProToolsService: PdfProToolsService;
}

export interface IActionRunReport {
  readonly outputPath: string;
  readonly executedSteps: readonly {
    readonly stepId: string;
    readonly label: string;
    readonly ok: boolean;
    readonly message: string;
  }[];
}

/**
 * Registers real IActionStep handlers into ActionStepRegistry (Open/Closed) and executes batch sequences.
 */
export class ActionWizardService {
  public readonly registry = new ActionStepRegistry();

  public constructor(deps: IActionWizardDeps) {
    this.registerBuiltInSteps(deps);
  }

  public async runSequence(input: RunAutomationInput): Promise<Result<IActionRunReport, IAppError>> {
    try {
      const sourcePath = resolve(input.filePath);
      const targetPath = resolve(input.outputPath ?? input.filePath);
      if (targetPath !== sourcePath) {
        await copyFile(sourcePath, targetPath);
      }

      const executedSteps: Array<{
        readonly stepId: string;
        readonly label: string;
        readonly ok: boolean;
        readonly message: string;
      }> = [];

      for (const stepId of input.stepIds) {
        const step = this.registry.getById(stepId);
        if (!step) {
          executedSteps.push({
            stepId,
            label: stepId,
            ok: false,
            message: `No registered ActionStep handler for "${stepId}".`,
          });
          continue;
        }

        const ctx: IActionStepContext = {
          documentId: input.documentId,
          filePath: targetPath,
          params: {},
        };
        const validation = step.validate(ctx.params);
        if (!validation.ok) {
          executedSteps.push({
            stepId,
            label: step.label,
            ok: false,
            message: validation.error.message,
          });
          continue;
        }

        const res = await step.execute(ctx);
        executedSteps.push({
          stepId,
          label: step.label,
          ok: res.ok,
          message: res.ok ? 'Completed' : res.error.message,
        });
      }

      return ok({
        outputPath: targetPath,
        executedSteps,
      });
    } catch (cause) {
      return err({
        code: 'AUTOMATION_RUN_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to run Action Wizard sequence.',
        cause,
      });
    }
  }

  private registerBuiltInSteps(deps: IActionWizardDeps): void {
    const steps: IActionStep[] = [
      {
        id: 'convert.ocr',
        label: 'OCR Scan',
        description: 'Recognize scanned text and embed searchable text layer',
        validate: () => ok(undefined),
        execute: async (ctx) => {
          const res = await deps.ocrJobService.runOcrJob(
            {
              jobId: `action-ocr-${Date.now()}`,
              documentId: ctx.documentId,
              filePath: ctx.filePath,
              languages: ['eng'],
              dpi: 150,
              embedTextLayer: true,
            },
            () => undefined,
            () => false,
          );
          return res.ok ? ok(undefined) : res;
        },
      },
      {
        id: 'pro.preflight',
        label: 'Preflight (PDF/A-2b)',
        description: 'Validate and auto-fix PDF/A-2b archival compliance',
        validate: () => ok(undefined),
        execute: async (ctx) => {
          const res = await deps.pdfPreflightService.autoFixFile({
            documentId: ctx.documentId,
            filePath: ctx.filePath,
            standard: 'pdfa-2b',
          });
          return res.ok ? ok(undefined) : res;
        },
      },
      {
        id: 'convert.optimize',
        label: 'Optimize & Compress',
        description: 'Strip unused objects and optimize PDF streams',
        validate: () => ok(undefined),
        execute: async (ctx) => {
          const res = await deps.convertExportService.compressPdf(
            {
              jobId: `action-cmp-${Date.now()}`,
              documentId: ctx.documentId,
              filePath: ctx.filePath,
              outputPath: ctx.filePath,
              preset: 'balanced',
              stripMetadata: false,
            },
            () => undefined,
            () => false,
          );
          return res.ok ? ok(undefined) : res;
        },
      },
      {
        id: 'protect.sanitize',
        label: 'Sanitize Document',
        description: 'Remove metadata, JavaScript, embedded files, and hidden layers',
        validate: () => ok(undefined),
        execute: async (ctx) => {
          const res = await deps.pdfSecurityService.sanitizeDocument({
            documentId: ctx.documentId,
            filePath: ctx.filePath,
            removeMetadata: true,
            removeJavaScript: true,
            removeEmbeddedFiles: true,
            removeHiddenLayers: true,
            outputPath: ctx.filePath,
          });
          return res.ok ? ok(undefined) : res;
        },
      },
      {
        id: 'protect.bates',
        label: 'Bates Numbering',
        description: 'Stamp sequential Bates identifiers across all pages',
        validate: () => ok(undefined),
        execute: async (ctx) => {
          const res = await deps.pdfSecurityService.applyBatesNumbering({
            documentId: ctx.documentId,
            filePath: ctx.filePath,
            prefix: 'DOC-',
            startNumber: 1,
            digits: 6,
            position: 'bottom-right',
            outputPath: ctx.filePath,
          });
          return res.ok ? ok(undefined) : res;
        },
      },
      {
        id: 'edit.watermark',
        label: 'Watermark',
        description: 'Apply CONFIDENTIAL watermark across pages',
        validate: () => ok(undefined),
        execute: async (ctx) => {
          const res = await deps.pdfEditingService.applyWatermark({
            documentId: ctx.documentId,
            filePath: ctx.filePath,
            text: 'CONFIDENTIAL',
            opacity: 0.2,
            rotationDeg: -45,
          });
          return res.ok ? ok(undefined) : res;
        },
      },
      {
        id: 'pro.accessibility',
        label: 'Accessibility Check & Tag',
        description: 'Add PDF/UA structure tags, language, and reading order',
        validate: () => ok(undefined),
        execute: async (ctx) => {
          const res = await deps.pdfProToolsService.fixAccessibility({
            documentId: ctx.documentId,
            filePath: ctx.filePath,
            language: 'en-US',
          });
          return res.ok ? ok(undefined) : res;
        },
      },
      {
        id: 'forms.flatten',
        label: 'Flatten Form Fields',
        description: 'Bake interactive AcroForm fields into static page content',
        validate: () => ok(undefined),
        execute: async (ctx) => {
          const res = await deps.pdfFormService.flattenForm({
            documentId: ctx.documentId,
            filePath: ctx.filePath,
          });
          return res.ok ? ok(undefined) : res;
        },
      },
    ];

    for (const step of steps) {
      this.registry.register(step);
    }
  }
}
