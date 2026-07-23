const assert = require('node:assert/strict');
const test = require('node:test');

const configCore = require('../core/config.js');
globalThis.XProCore = configCore;
const { createConfigStore } = require('../core/storage.js');
const { createRouter } = require('../core/messaging.js');
const { createFeatureRegistryShell } = require('../content/core/feature-registry.js');
const { createDomAdapter } = require('../content/core/dom-adapter.js');
const manifest = require('../manifest.json');

function createChromeStorage(initialValue) {
  let value = { ...initialValue };
  const listeners = new Set();
  return {
    chromeApi: {
      storage: {
        local: {
          async get() { return { ...value }; },
          async set(patch) { value = { ...value, ...patch }; }
        },
        onChanged: {
          addListener(listener) { listeners.add(listener); },
          removeListener(listener) { listeners.delete(listener); }
        }
      }
    },
    read: () => ({ ...value })
  };
}

test('migrates v1 settings without losing user values', async () => {
  const mock = createChromeStorage({
    geminiApiKey: '  saved-key  ',
    aiTone: 'witty',
    hidePromotedAds: false
  });
  const store = createConfigStore(mock.chromeApi);
  const config = await store.initialize();

  assert.equal(config.xproSchemaVersion, 2);
  assert.equal(config.geminiApiKey, 'saved-key');
  assert.equal(config.aiTone, 'witty');
  assert.equal(config.hidePromotedAds, false);
  assert.equal(config.enableAiReply, true);
  assert.deepEqual(mock.read(), config);
});

test('feature registry starts and stops a feature when config changes', async () => {
  const calls = [];
  const registry = createFeatureRegistryShell();
  registry.registerFeature({
    id: 'exporter',
    isEnabled: (config) => config.enableTweetExporter,
    start() {
      calls.push('start');
      return () => calls.push('stop');
    }
  });

  await registry.start({
    dom: {},
    messaging: {},
    getConfig: async () => ({ enableTweetExporter: true }),
    subscribeConfig: () => () => {}
  });
  await registry.applyConfig({ enableTweetExporter: false });
  await registry.applyConfig({ enableTweetExporter: true });

  assert.deepEqual(calls, ['start', 'stop', 'start']);
  assert.deepEqual(registry.getStatus().active, ['exporter']);
  registry.stop();
});

test('DOM adapter shares one MutationObserver across feature subscriptions', () => {
  const observers = [];
  class FakeMutationObserver {
    constructor(callback) {
      this.callback = callback;
      this.disconnected = false;
      observers.push(this);
    }
    observe() {}
    disconnect() { this.disconnected = true; }
  }

  const rootNode = {
    body: {},
    querySelectorAll() { return []; }
  };
  const dom = createDomAdapter({
    rootNode,
    MutationObserverClass: FakeMutationObserver,
    schedule: (callback) => callback()
  });

  const stopOne = dom.observe('.one', () => {});
  const stopTwo = dom.observe('.two', () => {});
  assert.equal(observers.length, 1);
  assert.deepEqual(dom.getStats(), { observerStarts: 1, subscriptions: 2, connected: true });

  stopOne();
  assert.equal(observers[0].disconnected, false);
  stopTwo();
  assert.equal(observers[0].disconnected, true);
});

test('message router returns async handler results through one runtime listener', async () => {
  let runtimeListener = null;
  const runtime = {
    onMessage: {
      addListener(listener) { runtimeListener = listener; },
      removeListener(listener) {
        if (runtimeListener === listener) runtimeListener = null;
      }
    }
  };
  const router = createRouter(runtime)
    .handle('health:ping', async () => ({ ready: true }))
    .start();

  const response = await new Promise((resolve) => {
    const keepChannelOpen = runtimeListener(
      { namespace: 'xpro', type: 'health:ping' },
      {},
      resolve
    );
    assert.equal(keepChannelOpen, true);
  });

  assert.deepEqual(response, { ok: true, data: { ready: true } });
  router.stop();
  assert.equal(runtimeListener, null);
});

test('manifest loads platform dependencies before features and bootstrap last', () => {
  const scripts = manifest.content_scripts[0].js;
  assert.equal(manifest.background.service_worker, 'background/service-worker.js');
  assert.deepEqual(scripts.slice(0, 4), [
    'core/config.js',
    'core/messaging.js',
    'content/core/dom-adapter.js',
    'content/core/feature-registry.js'
  ]);
  assert.equal(scripts.at(-1), 'content/bootstrap.js');
});
