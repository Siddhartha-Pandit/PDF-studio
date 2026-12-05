import { FileText, Lock, Monitor, Moon, Pencil, Sun } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import type { AppMode, ThemePreference } from '@shared/domain';
import {
  Badge,
  Button,
  Divider,
  EmptyState,
  Kbd,
  Select,
  Toolbar,
} from '@renderer/design-system';
import { cn, t, useHotkey } from '@renderer/lib';
import { AppProviders, useRendererServices, useTheme } from './providers';

function BootstrapShell(): JSX.Element {
  const { preference, resolvedTheme, setTheme } = useTheme();
  const { modeController, toolRegistry, shortcutRegistry } = useRendererServices();

  const [mode, setMode] = useState<AppMode>(() => modeController.getMode());
  const [toolCount, setToolCount] = useState<number>(() => toolRegistry.getAll().length);

  useEffect(() => {
    const unsubMode = modeController.subscribe(setMode);
    const unsubTools = toolRegistry.subscribe(() => {
      setToolCount(toolRegistry.getAll().length);
    });
    return () => {
      unsubMode();
      unsubTools();
    };
  }, [modeController, toolRegistry]);

  const toggleMode = useCallback(() => {
    if (mode === 'read') {
      modeController.enterEditMode();
    } else {
      void modeController.exitEditMode({ hasUnsavedChanges: false });
    }
  }, [mode, modeController]);

  const toggleModeShortcut = shortcutRegistry.get('mode.toggleEdit').currentCombo;
  useHotkey(toggleModeShortcut, toggleMode);

  const isEditing = mode === 'edit';

  return (
    <div className="flex h-full flex-col bg-app text-primary">
      <Toolbar label="Main toolbar" className="justify-between">
        <Toolbar.Group label="Document">
          <span className="inline-flex items-center gap-2 px-1 text-sm font-semibold text-primary">
            <FileText size={16} aria-hidden="true" />
            {t('app.name')}
          </span>
          <Divider orientation="vertical" className="mx-1 h-5" />
          <Badge variant={isEditing ? 'accent' : 'neutral'}>
            {isEditing ? (
              <>
                <Pencil size={12} aria-hidden="true" />
                {t('app.mode.edit')}
              </>
            ) : (
              <>
                <Lock size={12} aria-hidden="true" />
                {t('app.mode.read')}
              </>
            )}
          </Badge>
        </Toolbar.Group>

        <Toolbar.Group label="Mode and theme">
          <Button
            variant={isEditing ? 'primary' : 'secondary'}
            size="sm"
            onClick={toggleMode}
            trailingIcon={<Kbd size="sm">{toggleModeShortcut}</Kbd>}
          >
            {isEditing ? t('app.mode.toggleToRead') : t('app.mode.toggleToEdit')}
          </Button>

          <Divider orientation="vertical" className="mx-1 h-5" />

          <Select
            value={preference}
            onValueChange={(value) => void setTheme(value as ThemePreference)}
          >
            <Select.Trigger
              aria-label={t('app.theme.label')}
              size="sm"
              className="w-32"
            >
              <span className="inline-flex items-center gap-1.5">
                {resolvedTheme === 'dark' ? (
                  <Moon size={13} aria-hidden="true" />
                ) : preference === 'system' ? (
                  <Monitor size={13} aria-hidden="true" />
                ) : (
                  <Sun size={13} aria-hidden="true" />
                )}
                <Select.Value />
              </span>
            </Select.Trigger>
            <Select.Content>
              <Select.Item value="light">{t('app.theme.light')}</Select.Item>
              <Select.Item value="dark">{t('app.theme.dark')}</Select.Item>
              <Select.Item value="system">{t('app.theme.system')}</Select.Item>
            </Select.Content>
          </Select>
        </Toolbar.Group>
      </Toolbar>

      <main
        className={cn(
          'flex flex-1 items-center justify-center bg-canvas p-8 transition-colors',
          isEditing ? 'border-t-2 border-accent' : 'border-t-2 border-transparent',
        )}
      >
        <EmptyState
          icon={<FileText size={22} aria-hidden="true" />}
          title={t('app.name')}
          description={`${t('bootstrap.status.ready')} (${toolCount} tools registered).`}
          action={
            <div className="flex items-center gap-2 text-xs text-muted">
              <span>{t('app.theme.label')}:</span>
              <Badge variant="outline">{resolvedTheme}</Badge>
              <span>•</span>
              <span>{t('app.mode.read')}:</span>
              <Kbd>{toggleModeShortcut}</Kbd>
            </div>
          }
        />
      </main>
    </div>
  );
}

export function App(): JSX.Element {
  return (
    <AppProviders>
      <BootstrapShell />
    </AppProviders>
  );
}
