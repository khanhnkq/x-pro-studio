importScripts('../core/config.js', '../core/storage.js', '../core/messaging.js');

const configStore = XProCore.createConfigStore(chrome);
const router = XProMessaging.createRouter(chrome.runtime)
  .handle('health:ping', () => ({
    version: chrome.runtime.getManifest().version,
    schemaVersion: XProCore.SCHEMA_VERSION
  }))
  .handle('config:get', () => configStore.getConfig())
  .handle('config:set', (patch) => configStore.setConfig(patch))
  .start();

chrome.runtime.onInstalled.addListener(() => {
  configStore.initialize().catch((error) => {
    console.error('[X-Pro Studio] Storage migration failed:', error);
  });
});

chrome.runtime.onStartup.addListener(() => {
  configStore.initialize().catch((error) => {
    console.error('[X-Pro Studio] Storage initialization failed:', error);
  });
});

void router;
