import type { IActionStep } from './automation';
import type { IExporter } from './conversion';
import type { IAppError, Result } from './result';
import type { IToolDefinition } from './toolRegistry';
import type { IPluginManifest } from './workspace';

export type PluginPermission =
  | 'read:document'
  | 'write:annotations'
  | 'register:tool'
  | 'register:panel'
  | 'register:exporter'
  | 'register:actionStep';

export interface ISidebarPanelContribution {
  readonly id: string;
  readonly title: string;
  readonly icon: string;
}

export interface IPluginContext {
  readonly manifest: IPluginManifest;
  registerTool(tool: IToolDefinition): void;
  registerSidebarPanel(panel: ISidebarPanelContribution): void;
  registerExporter(exporter: IExporter): void;
  registerActionStep(step: IActionStep): void;
}

export interface IPlugin {
  readonly id: string;
  readonly manifest: IPluginManifest;
  activate(context: IPluginContext): Promise<Result<void, IAppError>> | Result<void, IAppError>;
  deactivate(): Promise<void> | void;
}
