(function (root, factory) {
  const api = factory();
  root.XProPlatform = Object.assign(root.XProPlatform || {}, api);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function createDomAdapter(options) {
    const rootNode = options.rootNode;
    const MutationObserverClass = options.MutationObserverClass;
    const schedule = options.schedule || ((callback) => requestAnimationFrame(callback));
    const subscriptions = new Map();
    let nextId = 1;
    let observer = null;
    let rescanScheduled = false;
    let observerStarts = 0;

    function scanNode(node, subscription) {
      if (!node || node.nodeType !== 1) return;
      if (typeof node.matches === 'function' && node.matches(subscription.selector)) {
        subscription.handler(node);
      }
      if (typeof node.querySelectorAll === 'function') {
        node.querySelectorAll(subscription.selector).forEach(subscription.handler);
      }
    }

    function scanDocument(subscription) {
      if (typeof rootNode.querySelectorAll !== 'function') return;
      rootNode.querySelectorAll(subscription.selector).forEach(subscription.handler);
    }

    function scheduleRescan() {
      if (rescanScheduled) return;
      if (![...subscriptions.values()].some((item) => item.rescanOnMutation)) return;
      rescanScheduled = true;
      schedule(() => {
        rescanScheduled = false;
        subscriptions.forEach((subscription) => {
          if (subscription.rescanOnMutation) scanDocument(subscription);
        });
      });
    }

    function onMutations(mutations) {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes || []) {
          subscriptions.forEach((subscription) => scanNode(node, subscription));
        }
      }
      scheduleRescan();
    }

    function ensureObserver() {
      if (observer || subscriptions.size === 0) return;
      observer = new MutationObserverClass(onMutations);
      observer.observe(rootNode.body || rootNode.documentElement || rootNode, {
        childList: true,
        subtree: true
      });
      observerStarts += 1;
    }

    function stopObserverIfIdle() {
      if (subscriptions.size !== 0 || !observer) return;
      observer.disconnect();
      observer = null;
    }

    function observe(selector, handler, observeOptions) {
      const id = nextId++;
      const subscription = {
        selector,
        handler,
        rescanOnMutation: Boolean(observeOptions && observeOptions.rescanOnMutation)
      };
      subscriptions.set(id, subscription);
      scanDocument(subscription);
      ensureObserver();

      return () => {
        subscriptions.delete(id);
        stopObserverIfIdle();
      };
    }

    function disconnect() {
      subscriptions.clear();
      if (observer) observer.disconnect();
      observer = null;
    }

    function getStats() {
      return { observerStarts, subscriptions: subscriptions.size, connected: Boolean(observer) };
    }

    return { observe, disconnect, getStats };
  }

  return { createDomAdapter };
});
