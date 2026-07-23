(function (root, factory) {
  const api = factory();
  root.XProMessaging = Object.assign(root.XProMessaging || {}, api);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const NAMESPACE = 'xpro';

  function createClient(runtime) {
    async function request(type, payload) {
      if (!runtime || typeof runtime.sendMessage !== 'function') {
        throw new Error('Chrome runtime messaging is unavailable.');
      }

      const response = await runtime.sendMessage({ namespace: NAMESPACE, type, payload });
      if (!response || response.ok !== true) {
        throw new Error(response && response.error ? response.error : `No response for ${type}.`);
      }
      return response.data;
    }

    return { request };
  }

  function createRouter(runtime) {
    const handlers = new Map();
    let listening = false;

    function handle(type, handler) {
      handlers.set(type, handler);
      return router;
    }

    function listener(message, sender, sendResponse) {
      if (!message || message.namespace !== NAMESPACE || !handlers.has(message.type)) return false;

      Promise.resolve()
        .then(() => handlers.get(message.type)(message.payload, sender))
        .then((data) => sendResponse({ ok: true, data }))
        .catch((error) => sendResponse({ ok: false, error: error.message || 'Unknown message error.' }));
      return true;
    }

    function start() {
      if (listening) return router;
      runtime.onMessage.addListener(listener);
      listening = true;
      return router;
    }

    function stop() {
      if (!listening) return;
      runtime.onMessage.removeListener(listener);
      listening = false;
    }

    const router = { handle, start, stop };
    return router;
  }

  return { NAMESPACE, createClient, createRouter };
});
