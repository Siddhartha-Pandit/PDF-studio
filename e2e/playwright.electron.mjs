/**
 * Playwright Electron E2E test runner for PDF Studio core flows (CLAUDE.md section 10).
 * Requires `playwright` and a built `out/main/index.js` bundle (`npm run build`).
 */
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';

async function main() {
  const mainEntry = resolve('out/main/index.js');
  if (!existsSync(mainEntry)) {
    throw new Error('Missing out/main/index.js. Run `npm run build` first.');
  }

  let electronLauncher;
  try {
    const pw = await import('playwright');
    electronLauncher = pw._electron;
  } catch {
    console.log('Playwright package is not installed; skipping Electron GUI launch (Vitest coreFlows.e2e.test.ts covers core pipelines).');
    process.exit(0);
  }

  const env = { ...process.env };
  delete env.ELECTRON_RUN_AS_NODE;

  const electronApp = await electronLauncher.launch({
    args: [mainEntry],
    env,
  });

  try {
    const window = await electronApp.firstWindow();
    await window.waitForLoadState('domcontentloaded');

    // Verify Read mode default & Edit mode toggle via Ctrl+E
    const editBtn = window.getByRole('button', { name: 'Edit' });
    await editBtn.waitFor({ timeout: 10000 });
    await window.keyboard.press('Control+e');
    await window.getByRole('button', { name: 'Done Editing' }).waitFor({ timeout: 5000 });

    // Verify Command Palette Ctrl+K opens
    await window.keyboard.press('Control+k');
    await window.getByPlaceholder('Type a command or tool name...').waitFor({ timeout: 5000 });

    console.log('Playwright Electron E2E smoke checks passed.');
  } finally {
    await electronApp.close();
  }
}

void main();
