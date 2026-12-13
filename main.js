import { app, BrowserWindow, ipcMain, session } from 'electron';
import { fileURLToPath } from 'node:url';
import { fileStore } from './storage.js';

const entry = new URL('./client/index.html', import.meta.url);
const allowed = new Set(['index.html', 'game.js', 'style.css'].map(file => new URL(file, entry).href));
app.enableSandbox();
if (!app.requestSingleInstanceLock()) app.quit();
else app.whenReady().then(open);

function open() {
  const profile = fileStore(app.getPath('userData'));
  const local = session.defaultSession;
  local.webRequest.onBeforeRequest(({ url }, callback) => callback({ cancel: !allowed.has(url) }));
  local.setPermissionRequestHandler((_, permission, callback) => callback(permission === 'pointerLock'));
  local.setPermissionCheckHandler((_, permission) => permission === 'pointerLock');
  const win = new BrowserWindow({
    width: 1360, height: 850, minWidth: 850, minHeight: 640, backgroundColor: '#111921',
    autoHideMenuBar: true,
    webPreferences: {
      preload: fileURLToPath(new URL('./preload.cjs', import.meta.url)),
      sandbox: true, nodeIntegration: false, contextIsolation: true,
    },
  });
  win.removeMenu();
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', event => event.preventDefault());
  win.webContents.on('will-attach-webview', event => event.preventDefault());
  const authorize = event => {
    if (event.sender !== win.webContents || event.senderFrame !== win.webContents.mainFrame ||
        event.senderFrame.url !== entry.href) throw new Error('Доступ запрещён');
  };
  let pending = Promise.resolve();
  ipcMain.handle('progress:read', async event => {
    authorize(event);
    await pending;
    return profile.read();
  });
  ipcMain.handle('progress:write', (event, state) => {
    authorize(event);
    const result = pending.then(() => profile.write(state));
    pending = result.catch(error => console.error('Сохранение не записано', error));
    return result;
  });
  app.on('window-all-closed', () => pending.then(() => app.quit()));
  win.loadURL(entry.href).catch(error => {
    console.error('Не удалось открыть локальную игру', error);
    app.exit(1);
  });
}
