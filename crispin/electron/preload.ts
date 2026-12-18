import { contextBridge, ipcRenderer } from 'electron';
import type { CrispinApi, JobEvent } from '../src/shared/types';

const api: CrispinApi & { setTheme(t: 'dark' | 'light'): Promise<void> } = {
  platform: () => ipcRenderer.invoke('crispin:platform'),
  catalog: () => ipcRenderer.invoke('crispin:catalog'),
  detect: () => ipcRenderer.invoke('crispin:detect'),
  install: (items) => ipcRenderer.invoke('crispin:install', items),
  retry: (id) => ipcRenderer.invoke('crispin:retry', id),
  skip: (id) => ipcRenderer.invoke('crispin:skip', id),
  cancelAll: () => ipcRenderer.invoke('crispin:cancelAll'),
  onJob: (cb) => {
    const listener = (_e: unknown, ev: JobEvent) => cb(ev);
    ipcRenderer.on('crispin:job', listener);
    return () => ipcRenderer.removeListener('crispin:job', listener);
  },
  addCustom: (input) => ipcRenderer.invoke('crispin:addCustom', input),
  removeCustom: (id) => ipcRenderer.invoke('crispin:removeCustom', id),
  openExternal: (url) => ipcRenderer.invoke('crispin:openExternal', url),
  openLogs: () => ipcRenderer.invoke('crispin:openLogs'),
  setTheme: (t) => ipcRenderer.invoke('crispin:theme', t),
};

contextBridge.exposeInMainWorld('crispin', api);
