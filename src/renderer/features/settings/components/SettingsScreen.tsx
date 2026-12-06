import { useEffect, useState } from 'react';
import type {
  AiProviderKind,
  ShortcutRegistry,
  ThemePreference,
} from '@shared/domain';
import {
  Badge,
  Button,
  Input,
  Kbd,
  Panel,
  PropertyRow,
  Select,
  Tabs,
  ToolWorkspace,
} from '@renderer/design-system';

export interface ISettingsScreenProps {
  readonly themePreference: ThemePreference;
  readonly onChangeTheme: (pref: ThemePreference) => void;
  readonly shortcutRegistry: ShortcutRegistry;
  readonly aiProvider: AiProviderKind;
  readonly aiModel: string;
  readonly aiEndpoint?: string;
  readonly aiApiKey?: string;
  readonly onChangeAiConfig: (
    provider: AiProviderKind,
    model: string,
    endpoint?: string,
    apiKey?: string,
  ) => void;
  readonly onBack: () => void;
}

export function SettingsScreen({
  themePreference,
  onChangeTheme,
  shortcutRegistry,
  aiProvider,
  aiModel,
  aiEndpoint = '',
  aiApiKey = '',
  onChangeAiConfig,
  onBack,
}: ISettingsScreenProps): JSX.Element {
  const [shortcuts, setShortcuts] = useState(() => shortcutRegistry.getAll());
  const [modelInput, setModelInput] = useState(aiModel);
  const [endpointInput, setEndpointInput] = useState(aiEndpoint);
  const [apiKeyInput, setApiKeyInput] = useState(aiApiKey);
  const [diagnostics, setDiagnostics] = useState<{
    readonly appVersion: string;
    readonly dbEngine: string;
    readonly crashLogCount: number;
  } | null>(null);
  const [updateMsg, setUpdateMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!window.pdfStudio?.extras?.getDiagnostics) return;
    void window.pdfStudio.extras.getDiagnostics().then((res) => {
      if (res.ok) setDiagnostics(res.value);
    });
  }, []);

  return (
    <ToolWorkspace
      title="Settings"
      subtitle="Appearance, keyboard shortcuts, and AI providers"
      onBack={onBack}
    >
      <div className="mx-auto max-w-2xl">
        <Tabs defaultValue="appearance">
          <Tabs.List className="mb-4">
            <Tabs.Trigger value="appearance">Theme</Tabs.Trigger>
            <Tabs.Trigger value="shortcuts">Shortcuts</Tabs.Trigger>
            <Tabs.Trigger value="ai">AI Provider</Tabs.Trigger>
            <Tabs.Trigger value="updates">Updates &amp; Diagnostics</Tabs.Trigger>
          </Tabs.List>

          <Tabs.Content value="appearance">
            <Panel className="p-4" scrollable={false}>
              <PropertyRow
                label="Color Theme"
                description="Follows system appearance or forces Light / Dark"
                control={
                  <Select
                    value={themePreference}
                    onValueChange={(val) => onChangeTheme(val as ThemePreference)}
                  >
                    <Select.Trigger aria-label="Color Theme" size="sm" className="w-36">
                      <Select.Value />
                    </Select.Trigger>
                    <Select.Content>
                      <Select.Item value="light">Light</Select.Item>
                      <Select.Item value="dark">Dark</Select.Item>
                      <Select.Item value="system">System</Select.Item>
                    </Select.Content>
                  </Select>
                }
              />
            </Panel>
          </Tabs.Content>

          <Tabs.Content value="shortcuts">
            <Panel className="p-4" scrollable={false}>
              <div className="mb-3 flex justify-end">
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    shortcutRegistry.reset();
                    setShortcuts(shortcutRegistry.getAll());
                  }}
                >
                  Reset Defaults
                </Button>
              </div>
              <div className="space-y-1">
                {shortcuts.map((binding) => (
                  <PropertyRow
                    key={binding.id}
                    label={binding.id}
                    control={<Kbd>{binding.currentCombo}</Kbd>}
                  />
                ))}
              </div>
            </Panel>
          </Tabs.Content>

          <Tabs.Content value="ai">
            <Panel className="space-y-3 p-4" scrollable={false}>
              <PropertyRow
                label="Provider"
                control={
                  <Select
                    value={aiProvider}
                    onValueChange={(val) =>
                      onChangeAiConfig(
                        val as AiProviderKind,
                        modelInput,
                        endpointInput || undefined,
                        apiKeyInput || undefined,
                      )
                    }
                  >
                    <Select.Trigger aria-label="AI Provider" size="sm" className="w-40">
                      <Select.Value />
                    </Select.Trigger>
                    <Select.Content>
                      <Select.Item value="ollama">Ollama (Local)</Select.Item>
                      <Select.Item value="gemini">Gemini</Select.Item>
                      <Select.Item value="openai">OpenAI</Select.Item>
                      <Select.Item value="anthropic">Anthropic</Select.Item>
                    </Select.Content>
                  </Select>
                }
              />
              <PropertyRow
                label="Model"
                control={
                  <Input
                    size="sm"
                    aria-label="AI Model"
                    className="w-40"
                    value={modelInput}
                    onChange={(e) => {
                      setModelInput(e.target.value);
                      onChangeAiConfig(
                        aiProvider,
                        e.target.value,
                        endpointInput || undefined,
                        apiKeyInput || undefined,
                      );
                    }}
                  />
                }
              />
              <PropertyRow
                label="Endpoint URL"
                description="Ollama host or custom OpenAI-compatible base URL"
                control={
                  <Input
                    size="sm"
                    aria-label="AI Endpoint"
                    className="w-48"
                    placeholder="http://localhost:11434"
                    value={endpointInput}
                    onChange={(e) => {
                      setEndpointInput(e.target.value);
                      onChangeAiConfig(
                        aiProvider,
                        modelInput,
                        e.target.value || undefined,
                        apiKeyInput || undefined,
                      );
                    }}
                  />
                }
              />
              <PropertyRow
                label="API Key"
                description="Optional for local Ollama; required for cloud providers"
                control={
                  <Input
                    size="sm"
                    type="password"
                    aria-label="AI API Key"
                    className="w-48"
                    placeholder="sk-... / key"
                    value={apiKeyInput}
                    onChange={(e) => {
                      setApiKeyInput(e.target.value);
                      onChangeAiConfig(
                        aiProvider,
                        modelInput,
                        endpointInput || undefined,
                        e.target.value || undefined,
                      );
                    }}
                  />
                }
              />
            </Panel>
          </Tabs.Content>

          <Tabs.Content value="updates">
            <Panel className="space-y-3 p-4" scrollable={false}>
              <PropertyRow
                label="Database Engine"
                control={
                  <Badge variant="subtle">
                    {diagnostics?.dbEngine === 'sqlite' ? 'SQLite (WAL)' : 'SQLite'}
                  </Badge>
                }
              />
              <PropertyRow
                label="Crash Reports Logged"
                control={
                  <Badge variant="neutral">{diagnostics?.crashLogCount ?? 0} local log(s)</Badge>
                }
              />
              <PropertyRow
                label="Application Updates"
                description={`Current version: ${diagnostics?.appVersion ?? '0.1.0'}`}
                control={
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      if (!window.pdfStudio?.extras) {
                        setUpdateMsg('PDF Studio 0.1.0 is up to date.');
                        return;
                      }
                      void window.pdfStudio.extras.checkUpdates().then((res) => {
                        setUpdateMsg(res.ok ? res.value.message : res.error.message);
                      });
                    }}
                  >
                    Check for Updates
                  </Button>
                }
              />
              {updateMsg ? <Badge variant="accent">{updateMsg}</Badge> : null}
            </Panel>
          </Tabs.Content>
        </Tabs>
      </div>
    </ToolWorkspace>
  );
}
