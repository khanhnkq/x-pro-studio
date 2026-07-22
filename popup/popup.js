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

  const config = await chrome.storage.local.get(defaultConfig);

  const geminiApiKey = document.getElementById('geminiApiKey');
  const toggleKeyVis = document.getElementById('toggleKeyVis');
  const aiTone = document.getElementById('aiTone');
  const hidePromotedAds = document.getElementById('hidePromotedAds');
  const hideRightSidebar = document.getElementById('hideRightSidebar');
  const hideViewCounts = document.getElementById('hideViewCounts');
  const enableBestTweetsSidebar = document.getElementById('enableBestTweetsSidebar');
  const enableTweetExporter = document.getElementById('enableTweetExporter');

  geminiApiKey.value = config.geminiApiKey || '';
  aiTone.value = config.aiTone || 'agreeable';
  hidePromotedAds.checked = !!config.hidePromotedAds;
  hideRightSidebar.checked = !!config.hideRightSidebar;
  hideViewCounts.checked = !!config.hideViewCounts;
  enableBestTweetsSidebar.checked = !!config.enableBestTweetsSidebar;
  enableTweetExporter.checked = !!config.enableTweetExporter;

  // Toggle API key visibility
  toggleKeyVis.addEventListener('click', () => {
    if (geminiApiKey.type === 'password') {
      geminiApiKey.type = 'text';
    } else {
      geminiApiKey.type = 'password';
    }
  });

  // Save changes automatically
  geminiApiKey.addEventListener('input', (e) => {
    chrome.storage.local.set({ geminiApiKey: e.target.value.trim() });
  });

  aiTone.addEventListener('change', (e) => {
    chrome.storage.local.set({ aiTone: e.target.value });
  });

  hidePromotedAds.addEventListener('change', (e) => {
    chrome.storage.local.set({ hidePromotedAds: e.target.checked });
  });

  hideRightSidebar.addEventListener('change', (e) => {
    chrome.storage.local.set({ hideRightSidebar: e.target.checked });
  });

  hideViewCounts.addEventListener('change', (e) => {
    chrome.storage.local.set({ hideViewCounts: e.target.checked });
  });

  enableBestTweetsSidebar.addEventListener('change', (e) => {
    chrome.storage.local.set({ enableBestTweetsSidebar: e.target.checked });
  });

  enableTweetExporter.addEventListener('change', (e) => {
    chrome.storage.local.set({ enableTweetExporter: e.target.checked });
  });
});
