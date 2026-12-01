import { app, BrowserWindow, ipcMain, shell } from 'electron';
import { join } from 'node:path';
import { ELECTRON_CHANNELS } from '@universal-ds/platform/electron';
import { deviceInfo, sha256 } from './capabilities';

function createWindow() {
  const window = new BrowserWindow({
    width: 1100,
    height: 860,
    minWidth: 380,
    show: false,
    autoHideMenuBar: true,
    title: 'universal-ds · Electron',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });

  window.once('ready-to-show', () => {
    window.show();
  });

  // Open external links in the OS browser, never inside the app.
  window.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url);
    return { action: 'deny' };
  });

  const devServer = process.env.ELECTRON_RENDERER_URL;
  if (!app.isPackaged && devServer) void window.loadURL(devServer);
  else void window.loadFile(join(__dirname, '../renderer/index.html'));
}

void app.whenReady().then(() => {
  ipcMain.handle(ELECTRON_CHANNELS.deviceInfo, () => deviceInfo());
  ipcMain.handle(ELECTRON_CHANNELS.sha256, (_event, input: unknown) => sha256(input));

  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
