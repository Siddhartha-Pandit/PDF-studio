import type { IActionStep } from './automation';
import type { IAiProvider } from './aiEngine';
import type { AnnotationType } from './annotation';
import type { IExporter } from './conversion';
import type { IOcrEngine } from './ocr';
import type { IPlugin } from './plugin';

export interface IAnnotationTypeDefinition {
  readonly id: AnnotationType;
  readonly label: string;
  readonly icon: string;
  readonly supportsColor: boolean;
}

export type RegistryListener = () => void;

/**
 * Generic Open/Closed registry backing extension points (CLAUDE.md section 5).
 */
export class BaseRegistry<T extends { readonly id: string }> {
  private readonly items = new Map<string, T>();
  private readonly listeners = new Set<RegistryListener>();

  public register(item: T): void {
    this.items.set(item.id, item);
    this.notify();
  }

  public unregister(id: string): boolean {
    const deleted = this.items.delete(id);
    if (deleted) {
      this.notify();
    }
    return deleted;
  }

  public getById(id: string): T | undefined {
    return this.items.get(id);
  }

  public getAll(): readonly T[] {
    return Array.from(this.items.values());
  }

  public clear(): void {
    this.items.clear();
    this.notify();
  }

  public subscribe(listener: RegistryListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}

export class ExporterRegistry extends BaseRegistry<IExporter> {}
export class OcrEngineRegistry extends BaseRegistry<IOcrEngine> {}
export class AiProviderRegistry extends BaseRegistry<IAiProvider> {}
export class ActionStepRegistry extends BaseRegistry<IActionStep> {}
export class AnnotationTypeRegistry extends BaseRegistry<IAnnotationTypeDefinition> {}
export class PluginRegistry extends BaseRegistry<IPlugin> {}

export const exporterRegistry = new ExporterRegistry();
export const ocrEngineRegistry = new OcrEngineRegistry();
export const aiProviderRegistry = new AiProviderRegistry();
export const actionStepRegistry = new ActionStepRegistry();
export const annotationTypeRegistry = new AnnotationTypeRegistry();
export const pluginRegistry = new PluginRegistry();
