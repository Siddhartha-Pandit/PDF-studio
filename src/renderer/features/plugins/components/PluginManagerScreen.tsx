import { Puzzle } from 'lucide-react';
import { useState } from 'react';
import type { IPluginManifest } from '@shared/domain';
import { Badge, Panel, Switch, ToolWorkspace } from '@renderer/design-system';

export interface IPluginManagerScreenProps {
  readonly onBack: () => void;
}

export function PluginManagerScreen({ onBack }: IPluginManagerScreenProps): JSX.Element {
  const [plugins, setPlugins] = useState<readonly IPluginManifest[]>([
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
      version: '0.9.4',
      description: 'Converts selected equation regions into editable LaTeX.',
      permissions: ['read:selection', 'register:tool'],
      enabled: false,
    },
  ]);

  const toggle = (id: string): void => {
    setPlugins((prev) =>
      prev.map((p) => (p.id === id ? { ...p, enabled: !p.enabled } : p)),
    );
  };

  return (
    <ToolWorkspace
      title="Plugin Manager"
      subtitle="Sandboxed extensions with declared manifest permissions"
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
                onCheckedChange={() => toggle(plugin.id)}
              />
            </div>
          </Panel>
        ))}
      </div>
    </ToolWorkspace>
  );
}
