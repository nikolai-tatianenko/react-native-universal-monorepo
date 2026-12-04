import { app, BrowserWindow, ipcMain, safeStorage, shell, type IpcMainInvokeEvent } from 'electron';
import { join } from 'node:path';
import { ELECTRON_CHANNELS } from '@universal-ds/platform/electron';
import { deviceInfo, sha256 } from './capabilities';
import { createRendererCheck } from './origin';
import { createSecureHandlers, type StringEncryption } from './secure';

const devServer = !app.isPackaged ? process.env.ELECTRON_RENDERER_URL : undefined;
const rendererFile = join(__dirname, '../renderer/index.html');
/** True only for URLs of this app's own renderer (see `createRendererCheck`). */
const isAppRenderer = createRendererCheck({ devServer, rendererFile });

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
  /**
   * Registers a secure handler that answers only the app's own renderer. The
   * channel signs with stored keys and returns vault secrets, so a frame from
   * anywhere else (a page the window was navigated to) gets `unsupported`.
   */
  const handle = (channel: string, run: (...args: unknown[]) => Promise<unknown>) =>
    ipcMain.handle(channel, (event: IpcMainInvokeEvent, ...args: unknown[]) =>
      isAppRenderer(event.senderFrame?.url)
        ? run(...args)
        : { ok: false, code: 'unsupported', message: 'Not the app renderer.' },
    );
  handle(C.secureCapabilities, () => secure.getCapabilities());
  handle(C.secureCreateKey, (alias: unknown, requireBiometry: unknown) =>
    secure.createSigningKey(alias, requireBiometry),
  );
  handle(C.securePublicKey, (alias: unknown) => secure.getPublicKey(alias));
  handle(C.secureSign, (alias: unknown, payload: unknown, prompt: unknown) =>
    secure.sign(alias, payload, prompt),
  );
  handle(C.secureDeleteKey, (alias: unknown) => secure.deleteKey(alias));
  handle(C.secureVaultSet, (key: unknown, value: unknown, requireBiometry: unknown) =>
    secure.vaultSet(key, value, requireBiometry),
  );
  handle(C.secureVaultGet, (key: unknown, prompt: unknown) => secure.vaultGet(key, prompt));
  handle(C.secureVaultDelete, (key: unknown) => secure.vaultDelete(key));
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

  // Never navigate the window away from the app: another page would inherit the preload.
  window.webContents.on('will-navigate', (event, url) => {
    if (!isAppRenderer(url)) event.preventDefault();
  });
  // A redirect during an allowed navigation must not land somewhere else either.
  window.webContents.on('will-redirect', (event, url) => {
    if (!isAppRenderer(url)) event.preventDefault();
  });

  if (devServer) void window.loadURL(devServer);
  else void window.loadFile(rendererFile);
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
