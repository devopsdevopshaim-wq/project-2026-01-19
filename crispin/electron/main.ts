import { app, BrowserWindow, ipcMain, net, shell } from 'electron';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { CustomProgramInput, JobAction, JobEvent, Platform } from '../src/shared/types';
import { CatalogStore, customPathFor } from './catalog-store';
import { Installer } from './installer';
import { detect, mockDetect, wingetAvailable } from './system';

const isDev = !!process.env.VITE_DEV_SERVER_URL;
const mock = process.platform !== 'win32' || process.env.CRISPIN_MOCK === '1';
const appRoot = app.getAppPath();
const resource = (...p: string[]) => (app.isPackaged ? join(process.resourcesPath, ...p) : join(appRoot, ...p));

const store = new CatalogStore(resource('data', 'catalog.json'), customPathFor(app.getPath('userData')));
const logDir = join(app.getPath('userData'), 'logs');
const installer = new Installer({
  mock,
  logDir,
  iconPath: resource('build', 'icon.ico'),
  fetcher: (url) => net.fetch(url, { redirect: 'follow' }),
});

let win: BrowserWindow | null = null;

const THEME = {
  dark: { color: '#0B1020', symbolColor: '#E5E7EB' },
  light: { color: '#F5F7FF', symbolColor: '#0B1020' },
};

function createWindow() {
  win = new BrowserWindow({
    width: 1200,
    height: 780,
    minWidth: 980,
    minHeight: 660,
    title: 'Crispin Software Home',
    backgroundColor: THEME.dark.color,
    icon: resource('build', process.platform === 'win32' ? 'icon.ico' : 'icon.png'),
    titleBarStyle: 'hidden',
    titleBarOverlay: { ...THEME.dark, height: 40 },
    show: false,
    webPreferences: {
      preload: join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.once('ready-to-show', () => win?.show());
  // Links open in the default browser, never inside the installer window.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) void shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!isDev || !url.startsWith(process.env.VITE_DEV_SERVER_URL!)) e.preventDefault();
  });
  if (isDev) void win.loadURL(process.env.VITE_DEV_SERVER_URL!);
  else void win.loadFile(join(appRoot, 'dist', 'index.html'));
}

installer.on('job', (e: JobEvent) => win?.webContents.send('crispin:job', e));

ipcMain.handle('crispin:platform', async (): Promise<Platform> => ({
  os: process.platform,
  mock,
  wingetAvailable: mock ? true : await wingetAvailable(),
  version: app.getVersion(),
}));
ipcMain.handle('crispin:catalog', () => store.load());
ipcMain.handle('crispin:detect', async () => {
  const programs = store.load().programs;
  return mock ? mockDetect(programs) : detect(programs);
});
ipcMain.handle('crispin:install', (_e, items: { id: string; action: JobAction }[]) => {
  const byId = new Map(store.load().programs.map((p) => [p.id, p]));
  installer.enqueue(items.filter((i) => byId.has(i.id)).map((i) => ({ program: byId.get(i.id)!, action: i.action === 'update' ? 'update' : 'install' })));
});
ipcMain.handle('crispin:retry', (_e, id: string) => installer.retry(String(id)));
ipcMain.handle('crispin:skip', (_e, id: string) => installer.skip(String(id)));
ipcMain.handle('crispin:cancelAll', () => installer.cancelAll());
ipcMain.handle('crispin:addCustom', (_e, input: CustomProgramInput) => store.add(input));
ipcMain.handle('crispin:removeCustom', (_e, id: string) => store.remove(String(id)));
ipcMain.handle('crispin:openExternal', (_e, url: string) => {
  if (typeof url === 'string' && url.startsWith('https://')) return shell.openExternal(url);
});
ipcMain.handle('crispin:openLogs', () => {
  if (existsSync(logDir)) return shell.openPath(logDir);
});
ipcMain.handle('crispin:theme', (_e, theme: 'dark' | 'light') => {
  const t = THEME[theme === 'light' ? 'light' : 'dark'];
  win?.setBackgroundColor(t.color);
  try { win?.setTitleBarOverlay({ ...t, height: 40 }); } catch { /* not supported on this platform */ }
});

app.whenReady().then(createWindow);
app.on('window-all-closed', () => app.quit());
