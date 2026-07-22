document.addEventListener('DOMContentLoaded', async () => {
  const defaultConfig = {
    geminiApiKey: '',
    aiTone: 'agreeable',
    hidePromotedAds: true,
    hideRightSidebar: true,
    hideViewCounts: false,
    enableBestTweetsSidebar: true,
    enableTweetExporter: true
  };

  const storage = globalThis.chrome?.storage?.local;
  const config = storage
    ? await storage.get(defaultConfig)
    : { ...defaultConfig };

  const geminiApiKey = document.getElementById('geminiApiKey');
  const toggleKeyVis = document.getElementById('toggleKeyVis');
  const aiTone = document.getElementById('aiTone');
  const hidePromotedAds = document.getElementById('hidePromotedAds');
  const hideRightSidebar = document.getElementById('hideRightSidebar');
  const hideViewCounts = document.getElementById('hideViewCounts');
  const enableBestTweetsSidebar = document.getElementById('enableBestTweetsSidebar');
  const enableTweetExporter = document.getElementById('enableTweetExporter');
  const statusBadge = document.getElementById('statusBadge');
  const statusText = document.getElementById('statusText');

  const save = (value) => storage?.set(value);
  const updateKeyStatus = (apiKey) => {
    const hasKey = Boolean(apiKey.trim());
    statusBadge.classList.toggle('connected', hasKey);
    statusText.textContent = hasKey ? 'API key đã lưu' : 'Cần API key';
  };

  geminiApiKey.value = config.geminiApiKey || '';
  aiTone.value = config.aiTone || 'agreeable';
  hidePromotedAds.checked = Boolean(config.hidePromotedAds);
  hideRightSidebar.checked = Boolean(config.hideRightSidebar);
  hideViewCounts.checked = Boolean(config.hideViewCounts);
  enableBestTweetsSidebar.checked = Boolean(config.enableBestTweetsSidebar);
  enableTweetExporter.checked = Boolean(config.enableTweetExporter);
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
    save({ geminiApiKey: apiKey });
    updateKeyStatus(apiKey);
  });

  aiTone.addEventListener('change', (event) => {
    save({ aiTone: event.target.value });
  });

  hidePromotedAds.addEventListener('change', (event) => {
    save({ hidePromotedAds: event.target.checked });
  });

  hideRightSidebar.addEventListener('change', (event) => {
    save({ hideRightSidebar: event.target.checked });
  });

  hideViewCounts.addEventListener('change', (event) => {
    save({ hideViewCounts: event.target.checked });
  });

  enableBestTweetsSidebar.addEventListener('change', (event) => {
    save({ enableBestTweetsSidebar: event.target.checked });
  });

  enableTweetExporter.addEventListener('change', (event) => {
    save({ enableTweetExporter: event.target.checked });
  });
});
