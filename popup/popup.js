document.addEventListener('DOMContentLoaded', async () => {
  const storage = globalThis.chrome?.storage?.local;
  const messaging = globalThis.chrome?.runtime && globalThis.XProMessaging
    ? XProMessaging.createClient(chrome.runtime)
    : null;

  async function getConfig() {
    if (messaging) {
      try {
        return await messaging.request('config:get');
      } catch (_) {
        // Direct storage fallback keeps the popup usable during service-worker reloads.
      }
    }
    const stored = storage ? await storage.get(null) : {};
    return XProCore.normalizeConfig(stored);
  }

  async function saveConfig(patch) {
    if (messaging) {
      try {
        return await messaging.request('config:set', patch);
      } catch (_) {
        // Fall through to local storage when the background worker is unavailable.
      }
    }
    if (storage) await storage.set(XProCore.sanitizePatch(patch));
    return null;
  }

  const config = await getConfig();
  const geminiApiKey = document.getElementById('geminiApiKey');
  const toggleKeyVis = document.getElementById('toggleKeyVis');
  const aiTone = document.getElementById('aiTone');
  const enableAiReply = document.getElementById('enableAiReply');
  const hidePromotedAds = document.getElementById('hidePromotedAds');
  const hideRightSidebar = document.getElementById('hideRightSidebar');
  const hideViewCounts = document.getElementById('hideViewCounts');
  const enableBestTweetsSidebar = document.getElementById('enableBestTweetsSidebar');
  const enableTweetExporter = document.getElementById('enableTweetExporter');
  const statusBadge = document.getElementById('statusBadge');
  const statusText = document.getElementById('statusText');

  const updateKeyStatus = (apiKey) => {
    const hasKey = Boolean(apiKey.trim());
    statusBadge.classList.toggle('connected', hasKey);
    statusText.textContent = hasKey ? 'API key đã lưu' : 'Cần API key';
  };

  geminiApiKey.value = config.geminiApiKey;
  aiTone.value = config.aiTone;
  enableAiReply.checked = config.enableAiReply;
  hidePromotedAds.checked = config.hidePromotedAds;
  hideRightSidebar.checked = config.hideRightSidebar;
  hideViewCounts.checked = config.hideViewCounts;
  enableBestTweetsSidebar.checked = config.enableBestTweetsSidebar;
  enableTweetExporter.checked = config.enableTweetExporter;
  updateKeyStatus(geminiApiKey.value);

  toggleKeyVis.addEventListener('click', () => {
    const revealKey = geminiApiKey.type === 'password';
    geminiApiKey.type = revealKey ? 'text' : 'password';
    toggleKeyVis.setAttribute('aria-pressed', String(revealKey));
    toggleKeyVis.setAttribute('aria-label', revealKey ? 'Ẩn API key' : 'Hiện API key');
    geminiApiKey.focus();
  });

  geminiApiKey.addEventListener('input', (event) => {
    const apiKey = event.target.value.trim();
    void saveConfig({ geminiApiKey: apiKey });
    updateKeyStatus(apiKey);
  });

  aiTone.addEventListener('change', (event) => {
    void saveConfig({ aiTone: event.target.value });
  });

  for (const control of [
    enableAiReply,
    hidePromotedAds,
    hideRightSidebar,
    hideViewCounts,
    enableBestTweetsSidebar,
    enableTweetExporter
  ]) {
    control.addEventListener('change', (event) => {
      void saveConfig({ [event.target.id]: event.target.checked });
    });
  }
});
