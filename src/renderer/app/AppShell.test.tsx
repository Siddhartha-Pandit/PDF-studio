import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from './App';
import { useWorkspaceStore } from './workspaceStore';
import { useViewerStore } from '@renderer/features/viewer';

describe.each(['light', 'dark'] as const)('AppShell in %s theme', (theme) => {
  beforeEach(() => {
    window.localStorage.setItem('pdf-studio:theme', theme);
    document.documentElement.setAttribute('data-theme', theme);
    useWorkspaceStore.setState({
      activeScreen: 'viewer',
      focusMode: false,
      commandPaletteOpen: false,
      readAloudOpen: false,
      annotationExportOpen: false,
      unsavedDialogOpen: false,
    });
    useViewerStore.setState({
      selectedText: null,
      viewStatus: 'ready',
    });
  });

  it('starts in Read mode, shows floating selection toolbar, and toggles Edit mode with Save/Save As/Discard/Cancel', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(document.documentElement.getAttribute('data-theme')).toBe(theme);

    // Read mode annotation toolbar is active by default
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sticky Note' })).toBeInTheDocument();

    // Select sample text -> shows floating toolbar with highlight colors & Ask AI
    await user.click(screen.getByRole('button', { name: 'Select Sample Text' }));
    expect(screen.getByRole('toolbar', { name: 'Text selection actions' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Highlight yellow' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ask AI' })).toBeInTheDocument();

    // Enter Edit mode via Ctrl+E -> Edit button becomes Done Editing & Edit toolbar renders from registry
    await user.keyboard('{Control>}e{/Control}');
    expect(screen.getByRole('button', { name: 'Done Editing' })).toBeInTheDocument();
    expect(screen.getByText('Editing')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit Text' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Watermark' })).toBeInTheDocument();

    // Mark dirty via shared CommandStack -> Undo button enables and can undo/redo
    await user.click(screen.getByRole('button', { name: 'Mark Edited' }));
    const undoBtn = screen.getByRole('button', { name: 'Undo' });
    expect(undoBtn).toBeEnabled();
    await user.click(undoBtn);
    expect(screen.getByRole('button', { name: 'Redo' })).toBeEnabled();
    await user.click(screen.getByRole('button', { name: 'Redo' }));

    // Attempt exit while dirty -> Save / Save As / Discard / Cancel dialog appears
    await user.click(screen.getByRole('button', { name: 'Done Editing' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save As' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Discard' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument();
  });

  it('enforces ModeController guard on edit tools in Read mode and opens Command Palette with Ctrl+K', async () => {
    const user = userEvent.setup();
    render(<App />);

    // Try running an Edit-only tool via Ctrl+K while in Read mode -> blocked by ModeController
    await user.keyboard('{Control>}k{/Control}');
    const searchInput = screen.getByPlaceholderText('Type a command or tool name...');
    await user.type(searchInput, 'Watermark');
    await user.click(screen.getByRole('button', { name: /Watermark/i }));
    expect(screen.getAllByText(/requires Edit mode/i).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument();

    // Navigate to All Tools and Redact via Ctrl+K
    await user.keyboard('{Control>}k{/Control}');
    const searchInput2 = screen.getByPlaceholderText('Type a command or tool name...');
    await user.type(searchInput2, 'All Tools');
    await user.click(screen.getByRole('button', { name: /All Tools/i }));

    expect(screen.getByRole('heading', { level: 1, name: 'All Tools' })).toBeInTheDocument();

    // Open Redact screen from All Tools grid
    await user.click(screen.getByRole('button', { name: /Redact Permanently remove/i }));
    expect(screen.getByRole('heading', { level: 1, name: 'Redact' })).toBeInTheDocument();
  });
});
