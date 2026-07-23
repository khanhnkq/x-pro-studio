(function (root, factory) {
  const api = factory();
  root.XProCore = Object.assign(root.XProCore || {}, api);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const SCHEMA_VERSION = 2;

  const DEFAULT_CONFIG = Object.freeze({
    xproSchemaVersion: SCHEMA_VERSION,
    geminiApiKey: '',
    aiTone: 'agreeable',
    enableAiReply: true,
    hidePromotedAds: true,
    hideRightSidebar: true,
    hideViewCounts: false,
    enableBestTweetsSidebar: true,
    enableTweetExporter: true
  });

  const CONFIG_KEYS = new Set(Object.keys(DEFAULT_CONFIG));

  function pickConfig(value) {
    const source = value && typeof value === 'object' ? value : {};
    const config = {};
    for (const key of CONFIG_KEYS) {
      if (Object.prototype.hasOwnProperty.call(source, key)) config[key] = source[key];
    }
    return config;
  }

  function normalizeConfig(value) {
    const input = pickConfig(value);
    const config = { ...DEFAULT_CONFIG, ...input, xproSchemaVersion: SCHEMA_VERSION };

    config.geminiApiKey = typeof config.geminiApiKey === 'string' ? config.geminiApiKey.trim() : '';
    config.aiTone = typeof config.aiTone === 'string' ? config.aiTone : DEFAULT_CONFIG.aiTone;

    for (const key of [
      'enableAiReply',
      'hidePromotedAds',
      'hideRightSidebar',
      'hideViewCounts',
      'enableBestTweetsSidebar',
      'enableTweetExporter'
    ]) {
      config[key] = Boolean(config[key]);
    }

    return config;
  }

  function sanitizePatch(value) {
    const patch = pickConfig(value);
    delete patch.xproSchemaVersion;
    return patch;
  }

  return {
    SCHEMA_VERSION,
    DEFAULT_CONFIG,
    CONFIG_KEYS,
    normalizeConfig,
    sanitizePatch
  };
});
