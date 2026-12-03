import { app, BrowserWindow, ipcMain, safeStorage, shell } from 'electron';
import { join } from 'node:path';
import { ELECTRON_CHANNELS } from '@universal-ds/platform/electron';
import { deviceInfo, sha256 } from './capabilities';
import { createSecureHandlers, type StringEncryption } from './secure';

/**
 * safeStorage as the secure store's encryption. On Linux without a keyring,
 * Electron falls back to a hard-coded password ('basic_text'); that is not
 * real protection, so it counts as unavailable and nothing is stored.
 */
const osEncryption: StringEncryption = {
  isEncryptionAvailable: async () =>
    (await safeStorage.isAsyncEncryptionAvailable()) &&
    !(process.platform === 'linux' && safeStorage.getSelectedStorageBackend() === 'basic_text'),
  encryptString: (plainText) => safeStorage.encryptStringAsync(plainText),
  decryptString: async (encrypted) => (await safeStorage.decryptStringAsync(encrypted)).result,
};

function registerSecureHandlers() {
  const secure = createSecureHandlers({
    dir: join(app.getPath('userData'), 'secure'),
    encryption: osEncryption,
  });
  const C = ELECTRON_CHANNELS;
  ipcMain.handle(C.secureCapabilities, () => secure.getCapabilities());
  ipcMain.handle(C.secureCreateKey, (_e, alias: unknown, requireBiometry: unknown) =>
    secure.createSigningKey(alias, requireBiometry),
  );
  ipcMain.handle(C.securePublicKey, (_e, alias: unknown) => secure.getPublicKey(alias));
  ipcMain.handle(C.secureSign, (_e, alias: unknown, payload: unknown, prompt: unknown) =>
    secure.sign(alias, payload, prompt),
  );
  ipcMain.handle(C.secureDeleteKey, (_e, alias: unknown) => secure.deleteKey(alias));
  ipcMain.handle(C.secureVaultSet, (_e, key: unknown, value: unknown, requireBiometry: unknown) =>
    secure.vaultSet(key, value, requireBiometry),
  );
  ipcMain.handle(C.secureVaultGet, (_e, key: unknown, prompt: unknown) =>
    secure.vaultGet(key, prompt),
  );
  ipcMain.handle(C.secureVaultDelete, (_e, key: unknown) => secure.vaultDelete(key));
}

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
  registerSecureHandlers();

  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
