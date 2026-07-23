(function () {
  const dom = XProPlatform.createDomAdapter({
    rootNode: document,
    MutationObserverClass: MutationObserver
  });
  const messaging = XProMessaging.createClient(chrome.runtime);

  async function getConfig() {
    try {
      return await messaging.request('config:get');
    } catch (_) {
      const stored = await chrome.storage.local.get(null);
      return XProCore.normalizeConfig(stored);
    }
  }

  function subscribeConfig(listener) {
    const handler = (changes, areaName) => {
      if (areaName !== 'local') return;
      getConfig().then((config) => listener(config, changes));
    };
    chrome.storage.onChanged.addListener(handler);
    return () => chrome.storage.onChanged.removeListener(handler);
  }

  function start() {
    XPro.start({ dom, messaging, getConfig, subscribeConfig }).catch((error) => {
      console.error('[X-Pro Studio] Platform bootstrap failed:', error);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once: true });
  } else {
    start();
  }
})();
