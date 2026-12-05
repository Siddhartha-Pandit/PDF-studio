import type { AppMode } from './modeController';

export const TOOL_CATEGORIES = [
  'view',
  'annotate',
  'edit',
  'organize',
  'forms',
  'protect',
  'convert',
  'ai',
  'pro',
] as const;

export type ToolCategory = (typeof TOOL_CATEGORIES)[number];

export type ToolModeAvailability = AppMode | 'both';

export interface IToolExecutionContext {
  readonly mode: AppMode;
  readonly payload?: unknown;
}

export interface IToolDefinition {
  readonly id: string;
  readonly label: string;
  readonly icon: string;
  readonly category: ToolCategory;
  readonly mode: ToolModeAvailability;
  readonly shortcut?: string;
  readonly description?: string;
  run(context?: IToolExecutionContext): Promise<void> | void;
}

export type ToolRegistryListener = () => void;

export interface IToolRegistry {
  register(tool: IToolDefinition): void;
  unregister(id: string): boolean;
  getById(id: string): IToolDefinition | undefined;
  getByCategory(category: ToolCategory): readonly IToolDefinition[];
  getCategories(): Readonly<Record<ToolCategory, readonly IToolDefinition[]>>;
  getAll(): readonly IToolDefinition[];
  clear(): void;
  subscribe(listener: ToolRegistryListener): () => void;
}

function createEmptyCategoryMap(): Record<ToolCategory, IToolDefinition[]> {
  return {
    view: [],
    annotate: [],
    edit: [],
    organize: [],
    forms: [],
    protect: [],
    convert: [],
    ai: [],
    pro: [],
  };
}

/**
 * Single data-driven registry for all tools (CLAUDE.md section 4).
 * Starts with empty categories; features register tools during initialization.
 */
export class ToolRegistry implements IToolRegistry {
  private readonly toolsById = new Map<string, IToolDefinition>();
  private readonly categories: Record<ToolCategory, IToolDefinition[]> = createEmptyCategoryMap();
  private readonly listeners = new Set<ToolRegistryListener>();

  public register(tool: IToolDefinition): void {
    const existing = this.toolsById.get(tool.id);
    if (existing) {
      this.removeFromCategory(existing);
    }
    this.toolsById.set(tool.id, tool);
    this.categories[tool.category].push(tool);
    this.notify();
  }

  public unregister(id: string): boolean {
    const existing = this.toolsById.get(id);
    if (!existing) {
      return false;
    }
    this.toolsById.delete(id);
    this.removeFromCategory(existing);
    this.notify();
    return true;
  }

  public getById(id: string): IToolDefinition | undefined {
    return this.toolsById.get(id);
  }

  public getByCategory(category: ToolCategory): readonly IToolDefinition[] {
    return [...this.categories[category]];
  }

  public getCategories(): Readonly<Record<ToolCategory, readonly IToolDefinition[]>> {
    return {
      view: [...this.categories.view],
      annotate: [...this.categories.annotate],
      edit: [...this.categories.edit],
      organize: [...this.categories.organize],
      forms: [...this.categories.forms],
      protect: [...this.categories.protect],
      convert: [...this.categories.convert],
      ai: [...this.categories.ai],
      pro: [...this.categories.pro],
    };
  }

  public getAll(): readonly IToolDefinition[] {
    return Array.from(this.toolsById.values());
  }

  public clear(): void {
    this.toolsById.clear();
    for (const category of TOOL_CATEGORIES) {
      this.categories[category] = [];
    }
    this.notify();
  }

  public subscribe(listener: ToolRegistryListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private removeFromCategory(tool: IToolDefinition): void {
    const bucket = this.categories[tool.category];
    const index = bucket.findIndex((item) => item.id === tool.id);
    if (index !== -1) {
      bucket.splice(index, 1);
    }
  }

  private notify(): void {
    for (const listener of this.listeners) {
      listener();
    }
  }
}

export const toolRegistry = new ToolRegistry();
