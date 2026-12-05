import { useState } from 'react';
import type {
  AiProviderKind,
  ShortcutRegistry,
  ThemePreference,
} from '@shared/domain';
import {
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
  readonly onChangeAiConfig: (provider: AiProviderKind, model: string) => void;
  readonly onBack: () => void;
}

export function SettingsScreen({
  themePreference,
  onChangeTheme,
  shortcutRegistry,
  aiProvider,
  aiModel,
  onChangeAiConfig,
  onBack,
}: ISettingsScreenProps): JSX.Element {
  const [shortcuts, setShortcuts] = useState(() => shortcutRegistry.getAll());
  const [modelInput, setModelInput] = useState(aiModel);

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
                    onValueChange={(val) => onChangeAiConfig(val as AiProviderKind, modelInput)}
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
                      onChangeAiConfig(aiProvider, e.target.value);
                    }}
                  />
                }
              />
            </Panel>
          </Tabs.Content>
        </Tabs>
      </div>
    </ToolWorkspace>
  );
}
