import { Puzzle } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { IPluginManifest } from '@shared/domain';
import { Badge, Panel, Switch, ToolWorkspace } from '@renderer/design-system';

export interface IPluginManagerScreenProps {
  readonly onBack: () => void;
}

const SAMPLE_PLUGINS: readonly IPluginManifest[] = [
  {
    id: 'plugin.bibtex',
    name: 'BibTeX & Citation Exporter',
    version: '1.2.0',
    description: 'Extracts DOI metadata and exports formatted BibTeX/APA citations.',
    permissions: ['read:document', 'register:exporter'],
    enabled: true,
  },
  {
    id: 'plugin.latex-math',
    name: 'Math OCR to LaTeX',
    version: '1.0.0',
    description: 'Converts selected equation regions into editable LaTeX.',
    permissions: ['read:document', 'register:tool'],
    enabled: false,
  },
];

export function PluginManagerScreen({ onBack }: IPluginManagerScreenProps): JSX.Element {
  const [plugins, setPlugins] = useState<readonly IPluginManifest[]>(SAMPLE_PLUGINS);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const loadPlugins = useCallback(async (): Promise<void> => {
    if (!window.pdfStudio?.extras) return;
    const res = await window.pdfStudio.extras.listPlugins();
    if (res.ok && res.value.length > 0) {
      setPlugins(res.value);
    }
  }, []);

  useEffect(() => {
    void loadPlugins();
  }, [loadPlugins]);

  const toggle = async (plugin: IPluginManifest): Promise<void> => {
    const nextEnabled = !plugin.enabled;
    if (!window.pdfStudio?.extras) {
      setPlugins((prev) =>
        prev.map((p) => (p.id === plugin.id ? { ...p, enabled: nextEnabled } : p)),
      );
      return;
    }

    const res = await window.pdfStudio.extras.togglePlugin(plugin.id, nextEnabled);
    if (res.ok) {
      setPlugins(res.value);
      setStatusMessage(`${plugin.name} ${nextEnabled ? 'enabled' : 'disabled'} in VM sandbox.`);
    } else {
      setStatusMessage(res.error.message);
    }
  };

  return (
    <ToolWorkspace
      title="Plugin Manager"
      subtitle="Sandboxed VM extensions with declared manifest permissions & SQLite persistence"
      loadingVariant="list"
      onBack={onBack}
    >
      <div className="mx-auto max-w-2xl space-y-3">
        {plugins.map((plugin) => (
          <Panel key={plugin.id} className="p-4" scrollable={false}>
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2">
                  <Puzzle size={15} className="text-secondary" />
                  <span className="text-sm font-semibold text-primary">{plugin.name}</span>
                  <Badge variant="neutral">v{plugin.version}</Badge>
                </div>
                <p className="text-xs text-secondary">{plugin.description}</p>
                <div className="flex flex-wrap gap-1">
                  {plugin.permissions.map((perm) => (
                    <Badge key={perm} variant="outline">
                      {perm}
                    </Badge>
                  ))}
                </div>
              </div>

              <Switch
                checked={plugin.enabled}
                aria-label={`Enable ${plugin.name}`}
                onCheckedChange={() => void toggle(plugin)}
              />
            </div>
          </Panel>
        ))}
        {statusMessage ? <Badge variant="accent">{statusMessage}</Badge> : null}
      </div>
    </ToolWorkspace>
  );
}
