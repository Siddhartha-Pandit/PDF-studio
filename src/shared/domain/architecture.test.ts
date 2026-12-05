import { describe, expect, it } from 'vitest';
import {
  ActionStepRegistry,
  AiProviderRegistry,
  AnnotationTypeRegistry,
  CommandStack,
  ExporterRegistry,
  ModeController,
  OcrEngineRegistry,
  PluginRegistry,
  err,
  ok,
  type ICommand,
} from './index';

describe('CommandStack with ModeController', () => {
  it('executes, undoes, and redoes commands while enforcing Read/Edit mode', async () => {
    const modeController = new ModeController();
    const stack = new CommandStack(modeController);
    let value = 0;

    const editCommand: ICommand = {
      id: 'edit-1',
      type: 'text.edit',
      label: 'Edit text',
      mode: 'edit',
      execute: () => {
        value += 1;
        return ok(undefined);
      },
      undo: () => {
        value -= 1;
        return ok(undefined);
      },
      serialize: () => ({
        id: 'edit-1',
        type: 'text.edit',
        mode: 'edit',
        payload: {},
        timestamp: 0,
      }),
    };

    // Rejected in Read mode
    const blocked = await stack.execute(editCommand);
    expect(blocked.ok).toBe(false);
    expect(stack.canUndo()).toBe(false);
    expect(value).toBe(0);

    // Allowed in Edit mode
    modeController.enterEditMode();
    const executed = await stack.execute(editCommand);
    expect(executed.ok).toBe(true);
    expect(value).toBe(1);
    expect(stack.canUndo()).toBe(true);

    // Undo in Edit mode
    const undone = await stack.undo();
    expect(undone.ok).toBe(true);
    expect(value).toBe(0);
    expect(stack.canRedo()).toBe(true);

    // Redo rejected if returned to Read mode
    await modeController.exitEditMode({ hasUnsavedChanges: false });
    const blockedRedo = await stack.redo();
    expect(blockedRedo.ok).toBe(false);
    expect(value).toBe(0);

    // Redo allowed back in Edit mode
    modeController.enterEditMode();
    const redone = await stack.redo();
    expect(redone.ok).toBe(true);
    expect(value).toBe(1);
  });
});

describe('Open/Closed Registries', () => {
  it('registers and retrieves items across Exporter, OCR, AI, ActionStep, AnnotationType, and Plugin registries', async () => {
    const exporters = new ExporterRegistry();
    exporters.register({
      id: 'docx',
      format: 'docx',
      label: 'Word',
      exportDocument: async (opts) => ok(opts.outputPath),
    });
    expect(exporters.getById('docx')?.label).toBe('Word');

    const ocrEngines = new OcrEngineRegistry();
    ocrEngines.register({
      id: 'tesseract',
      label: 'Tesseract.js',
      supportedLanguages: ['eng'],
      recognizePage: async (_bytes, pageNumber) =>
        ok({ pageNumber, fullText: 'sample', words: [] }),
    });
    expect(ocrEngines.getAll()).toHaveLength(1);

    const aiProviders = new AiProviderRegistry();
    aiProviders.register({
      id: 'ollama',
      kind: 'ollama',
      label: 'Ollama',
      complete: async () => ok({ answer: 'ok', citations: [] }),
      embed: async () => ok([[0.1, 0.2]]),
    });
    expect(aiProviders.getById('ollama')?.kind).toBe('ollama');

    const actionSteps = new ActionStepRegistry();
    actionSteps.register({
      id: 'step-ocr',
      label: 'Run OCR',
      description: 'OCR step',
      validate: () => ok(undefined),
      execute: async () => ok(undefined),
    });
    expect(actionSteps.getById('step-ocr')?.label).toBe('Run OCR');

    const annotationTypes = new AnnotationTypeRegistry();
    annotationTypes.register({
      id: 'highlight',
      label: 'Highlight',
      icon: 'Highlighter',
      supportsColor: true,
    });
    expect(annotationTypes.getById('highlight')?.supportsColor).toBe(true);

    const plugins = new PluginRegistry();
    plugins.register({
      id: 'plugin.sample',
      manifest: {
        id: 'plugin.sample',
        name: 'Sample',
        version: '1.0.0',
        description: 'Demo plugin',
        permissions: ['read:document'],
        enabled: true,
      },
      activate: () => err({ code: 'NOT_WIRED', message: 'stub' }),
      deactivate: () => undefined,
    });
    expect(plugins.getById('plugin.sample')?.manifest.name).toBe('Sample');
  });
});
