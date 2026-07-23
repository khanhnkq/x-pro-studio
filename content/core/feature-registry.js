(function (root, factory) {
  const api = factory();
  root.XProPlatform = Object.assign(root.XProPlatform || {}, api);
  root.XPro = root.XPro || api.createFeatureRegistryShell();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  function createFeatureRegistryShell() {
    const definitions = new Map();
    const active = new Map();
    let runtime = null;
    let config = {};

    function registerFeature(definition) {
      if (!definition || !definition.id || typeof definition.start !== 'function') {
        throw new Error('A feature requires an id and start(context) function.');
      }
      if (definitions.has(definition.id)) throw new Error(`Feature already registered: ${definition.id}`);
      definitions.set(definition.id, definition);
      if (runtime) void reconcileFeature(definition);
    }

    function isEnabled(definition) {
      return typeof definition.isEnabled === 'function' ? definition.isEnabled(config) : true;
    }

    async function reconcileFeature(definition) {
      const enabled = isEnabled(definition);
      const running = active.has(definition.id);

      if (enabled && !running) {
        const cleanup = await definition.start({
          dom: runtime.dom,
          messaging: runtime.messaging,
          config: { ...config },
          getConfig: () => ({ ...config })
        });
        active.set(definition.id, typeof cleanup === 'function' ? cleanup : function () {});
      } else if (!enabled && running) {
        active.get(definition.id)();
        active.delete(definition.id);
      }
    }

    async function applyConfig(nextConfig, changes) {
      config = { ...nextConfig };
      for (const definition of definitions.values()) {
        await reconcileFeature(definition);
        if (active.has(definition.id) && typeof definition.onConfigChange === 'function') {
          definition.onConfigChange({ ...config }, changes || {});
        }
      }
    }

    async function start(startOptions) {
      if (runtime) return;
      runtime = startOptions;
      config = await runtime.getConfig();
      for (const definition of definitions.values()) await reconcileFeature(definition);
      runtime.unsubscribeConfig = runtime.subscribeConfig((nextConfig, changes) => {
        void applyConfig(nextConfig, changes);
      });
    }

    function stop() {
      if (!runtime) return;
      if (runtime.unsubscribeConfig) runtime.unsubscribeConfig();
      active.forEach((cleanup) => cleanup());
      active.clear();
      runtime = null;
    }

    function getStatus() {
      return {
        registered: [...definitions.keys()],
        active: [...active.keys()],
        config: { ...config }
      };
    }

    return { registerFeature, start, stop, applyConfig, getStatus };
  }

  return { createFeatureRegistryShell };
});
