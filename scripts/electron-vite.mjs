import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const pkgDir = dirname(require.resolve('electron-vite/package.json'));
const cliPath = join(pkgDir, 'bin', 'electron-vite.js');

const env = { ...process.env };
// Ensure Electron does not boot in Node-only mode when launched from Electron-based IDEs.
delete env.ELECTRON_RUN_AS_NODE;

const child = spawn(process.execPath, [cliPath, ...process.argv.slice(2)], {
  stdio: 'inherit',
  env,
});

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }
  process.exit(code ?? 0);
});
