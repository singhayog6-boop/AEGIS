const { app, BrowserWindow, shell } = require('electron');
const path = require('node:path');
const { spawn } = require('node:child_process');
const http = require('node:http');

const PORT = Number(process.env.PORT || 3000);
const URL = `http://127.0.0.1:${PORT}`;
let serverProcess = null;

function waitForServer(url, timeoutMs = 30000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const tick = () => {
      const req = http.get(url, (res) => {
        res.resume();
        resolve();
      });
      req.on('error', () => {
        if (Date.now() - start > timeoutMs) return reject(new Error('Server did not start in time.'));
        setTimeout(tick, 500);
      });
      req.setTimeout(2000, () => {
        req.destroy();
        if (Date.now() - start > timeoutMs) return reject(new Error('Server did not start in time.'));
        setTimeout(tick, 500);
      });
    };
    tick();
  });
}

function startServer() {
  const cwd = path.join(__dirname, '..');
  const npmCmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  serverProcess = spawn(npmCmd, ['run', 'start'], {
    cwd,
    env: { ...process.env, PORT: String(PORT) },
    stdio: 'inherit',
    shell: false,
  });
  serverProcess.on('exit', (code) => {
    if (!app.isQuitting) {
      console.error(`AEGIS server exited (${code ?? 'unknown'})`);
    }
  });
}

async function createWindow() {
  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1100,
    minHeight: 700,
    title: 'AEGIS AI',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    shell.openExternal(url);
    return { action: 'deny' };
  });

  await win.loadURL(URL);
}

app.whenReady().then(async () => {
  startServer();
  await waitForServer(URL);
  await createWindow();

  app.on('activate', async () => {
    if (BrowserWindow.getAllWindows().length === 0) await createWindow();
  });
});

app.on('before-quit', () => {
  app.isQuitting = true;
  if (serverProcess && !serverProcess.killed) {
    try { serverProcess.kill(); } catch {}
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
