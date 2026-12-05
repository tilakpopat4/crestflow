import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('crestflowDesktop', {
  getAppVersion: (): Promise<string> => ipcRenderer.invoke('crestflow:get-version'),
  getLicenseStatus: (): Promise<{ valid: boolean; status: string; reason: string }> =>
    ipcRenderer.invoke('crestflow:license-status'),
  submitLicenseToken: (token: string): Promise<{ valid: boolean; status: string; reason: string }> =>
    ipcRenderer.invoke('crestflow:submit-license', token),
  checkForUpdates: (): Promise<{ updateAvailable: boolean; version?: string; error?: string }> =>
    ipcRenderer.invoke('crestflow:check-updates'),
  openExternalUrl: (url: string): Promise<boolean> =>
    ipcRenderer.invoke('crestflow:open-external', url),
});
