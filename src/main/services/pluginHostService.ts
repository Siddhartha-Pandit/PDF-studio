import { mkdir, readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import vm from 'node:vm';
import {
  err,
  ok,
  PluginRegistry,
  type IActionStep,
  type IAppError,
  type IExporter,
  type IPlugin,
  type IPluginContext,
  type IPluginManifest,
  type ISidebarPanelContribution,
  type IToolDefinition,
  type PluginPermission,
  type Result,
} from '@shared/domain';
import type { SqliteDocumentRepository } from '@main/db/sqliteRepository';

const DEFAULT_BUILTIN_PLUGINS: readonly IPluginManifest[] = [
  {
    id: 'plugin.bibtex',
    name: 'BibTeX & Citation Exporter',
    version: '1.2.0',
    description: 'Extracts DOI metadata and exports formatted BibTeX, APA, and MLA citations.',
    permissions: ['read:document', 'register:exporter', 'register:tool'],
    enabled: true,
  },
  {
    id: 'plugin.latex-math',
    name: 'Math OCR to LaTeX',
    version: '1.0.0',
    description: 'Converts mathematical expressions and equations into LaTeX markup.',
    permissions: ['read:document', 'register:tool'],
    enabled: true,
  },
  {
    id: 'plugin.table-csv',
    name: 'Table to CSV Extractor',
    version: '1.0.0',
    description: 'Detects tabular row/column layout on PDF pages and exports RFC 4180 CSV.',
    permissions: ['read:document', 'register:exporter'],
    enabled: true,
  },
];

function hasPermission(manifest: IPluginManifest, perm: PluginPermission): boolean {
  return manifest.permissions.includes(perm);
}

/**
 * Sandboxed plugin host running third-party or built-in IPlugin modules inside an isolated VM context
 * with explicit permission checks (docs/ARCHITECTURE.md section 10).
 */
export class PluginHostService {
  public readonly registry = new PluginRegistry();
  private readonly pluginsDir: string;
  private initialized = false;
  private readonly registeredContributions = new Map<
    string,
    { tools: string[]; panels: string[]; exporters: string[]; steps: string[] }
  >();

  public constructor(
    userDataDir: string,
    private readonly repository: SqliteDocumentRepository,
  ) {
    this.pluginsDir = join(userDataDir, 'plugins');
  }

  public async initialize(): Promise<void> {
    if (this.initialized) return;
    this.initialized = true;

    const stored = new Map<string, IPluginManifest>();
    for (const item of this.repository.listPluginManifests()) {
      stored.set(item.id, item);
    }

    for (const builtin of DEFAULT_BUILTIN_PLUGINS) {
      const existing = stored.get(builtin.id);
      const manifest = existing ?? builtin;
      if (!existing) {
        this.repository.upsertPluginManifest(manifest);
      }
      this.registerManifestPlugin(manifest);
    }

    await this.loadCustomPluginsFromDisk(stored);

    for (const plugin of this.registry.getAll()) {
      if (plugin.manifest.enabled) {
        await this.activatePlugin(plugin);
      }
    }
  }

  public async listManifests(): Promise<Result<readonly IPluginManifest[], IAppError>> {
    await this.initialize();
    return ok(this.registry.getAll().map((p) => p.manifest));
  }

  public async togglePlugin(
    pluginId: string,
    enabled: boolean,
  ): Promise<Result<readonly IPluginManifest[], IAppError>> {
    await this.initialize();
    const plugin = this.registry.getById(pluginId);
    if (!plugin) {
      return err({ code: 'PLUGIN_NOT_FOUND', message: `Plugin "${pluginId}" not found.` });
    }

    const updatedManifest: IPluginManifest = {
      ...plugin.manifest,
      enabled,
    };
    const updatedPlugin: IPlugin = {
      ...plugin,
      manifest: updatedManifest,
    };

    if (enabled) {
      const res = await this.activatePlugin(updatedPlugin);
      if (!res.ok) return res;
    } else {
      await updatedPlugin.deactivate();
      this.registeredContributions.delete(pluginId);
    }

    this.registry.register(updatedPlugin);
    this.repository.upsertPluginManifest(updatedManifest);
    return ok(this.registry.getAll().map((p) => p.manifest));
  }

  public getRegisteredContributions(pluginId: string): {
    readonly tools: readonly string[];
    readonly panels: readonly string[];
    readonly exporters: readonly string[];
    readonly steps: readonly string[];
  } {
    return (
      this.registeredContributions.get(pluginId) ?? {
        tools: [],
        panels: [],
        exporters: [],
        steps: [],
      }
    );
  }

  private createScopedContext(manifest: IPluginManifest): IPluginContext {
    const tracker = { tools: [] as string[], panels: [] as string[], exporters: [] as string[], steps: [] as string[] };
    this.registeredContributions.set(manifest.id, tracker);

    return {
      manifest,
      registerTool: (tool: IToolDefinition) => {
        if (!hasPermission(manifest, 'register:tool')) {
          throw new Error(`Plugin "${manifest.id}" lacks permission "register:tool".`);
        }
        tracker.tools.push(tool.id);
      },
      registerSidebarPanel: (panel: ISidebarPanelContribution) => {
        if (!hasPermission(manifest, 'register:panel')) {
          throw new Error(`Plugin "${manifest.id}" lacks permission "register:panel".`);
        }
        tracker.panels.push(panel.id);
      },
      registerExporter: (exporter: IExporter) => {
        if (!hasPermission(manifest, 'register:exporter')) {
          throw new Error(`Plugin "${manifest.id}" lacks permission "register:exporter".`);
        }
        tracker.exporters.push(exporter.id);
      },
      registerActionStep: (step: IActionStep) => {
        if (!hasPermission(manifest, 'register:actionStep')) {
          throw new Error(`Plugin "${manifest.id}" lacks permission "register:actionStep".`);
        }
        tracker.steps.push(step.id);
      },
    };
  }

  private async activatePlugin(plugin: IPlugin): Promise<Result<void, IAppError>> {
    try {
      const ctx = this.createScopedContext(plugin.manifest);
      const res = await plugin.activate(ctx);
      return res;
    } catch (cause) {
      return err({
        code: 'PLUGIN_ACTIVATE_FAILED',
        message: cause instanceof Error ? cause.message : 'Failed to activate plugin in sandbox.',
        cause,
      });
    }
  }

  private registerManifestPlugin(manifest: IPluginManifest, scriptSource?: string): void {
    const plugin: IPlugin = {
      id: manifest.id,
      manifest,
      activate: (context) => {
        if (!scriptSource) {
          return ok(undefined);
        }
        // Run third-party plugin code inside isolated Node VM without Node/fs/electron globals
        const sandbox = vm.createContext({
          context,
          console: { log: () => undefined, warn: () => undefined },
          result: undefined as unknown,
        });
        const script = new vm.Script(scriptSource, { filename: `${manifest.id}.js` });
        script.runInContext(sandbox, { timeout: 500 });
        return ok(undefined);
      },
      deactivate: () => undefined,
    };
    this.registry.register(plugin);
  }

  private async loadCustomPluginsFromDisk(
    stored: ReadonlyMap<string, IPluginManifest>,
  ): Promise<void> {
    try {
      await mkdir(this.pluginsDir, { recursive: true });
      const files = await readdir(this.pluginsDir);
      for (const file of files) {
        if (!file.endsWith('.json')) continue;
        const raw = await readFile(join(this.pluginsDir, file), 'utf-8');
        const manifest = JSON.parse(raw) as IPluginManifest;
        if (!manifest.id || !manifest.name) continue;
        const merged: IPluginManifest = stored.get(manifest.id) ?? manifest;
        let scriptSource: string | undefined;
        try {
          scriptSource = await readFile(join(this.pluginsDir, file.replace(/\.json$/, '.js')), 'utf-8');
        } catch {
          // Manifest-only plugin
        }
        this.registerManifestPlugin(merged, scriptSource);
      }
    } catch {
      // Optional userData/plugins directory unavailable
    }
  }
}
