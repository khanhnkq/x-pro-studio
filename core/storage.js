(function (root, factory) {
  const api = factory(root.XProCore || {});
  root.XProCore = Object.assign(root.XProCore || {}, api);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (core) {
  function createConfigStore(chromeApi) {
    const storage = chromeApi && chromeApi.storage && chromeApi.storage.local;
    if (!storage) throw new Error('chrome.storage.local is unavailable.');

    async function initialize() {
      const stored = await storage.get(null);
      const config = core.normalizeConfig(stored);
      await storage.set(config);
      return config;
    }

    async function getConfig() {
      const stored = await storage.get(null);
      return core.normalizeConfig(stored);
    }

    async function setConfig(value) {
      const patch = core.sanitizePatch(value);
      const current = await getConfig();
      const next = core.normalizeConfig({ ...current, ...patch });
      await storage.set(next);
      return next;
    }

    function subscribe(listener) {
      if (!chromeApi.storage.onChanged) return function () {};

      const handler = (changes, areaName) => {
        if (areaName !== 'local') return;
        const relevant = Object.keys(changes).some((key) => core.CONFIG_KEYS.has(key));
        if (relevant) getConfig().then((config) => listener(config, changes));
      };

      chromeApi.storage.onChanged.addListener(handler);
      return () => chromeApi.storage.onChanged.removeListener(handler);
    }

    return { initialize, getConfig, setConfig, subscribe };
  }

  return { createConfigStore };
});
