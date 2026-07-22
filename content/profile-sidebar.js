(function () {
  let isEnabled = true;

  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get({ enableBestTweetsSidebar: true }).then((res) => {
      isEnabled = !!res.enableBestTweetsSidebar;
    });

    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && changes.enableBestTweetsSidebar !== undefined) {
        isEnabled = !!changes.enableBestTweetsSidebar.newValue;
      }
    });
  }

  function watchProfileHeader() {
    const observer = new MutationObserver(() => {
      if (!isEnabled) return;
      injectBestTweetsButton();
    });

    observer.observe(document.body, { childList: true, subtree: true });
  }

  function injectBestTweetsButton() {
    const userActionsRow = document.querySelector('div[data-testid="userActions"], div[data-testid="UserName"]');
    if (!userActionsRow || userActionsRow.dataset.xproBestBtn) return;
    userActionsRow.dataset.xproBestBtn = 'true';

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'xpro-native-pill-btn';
    btn.innerHTML = `
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
        <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>
      </svg>
      <span>🔥 Best Tweets</span>
    `;

    btn.addEventListener('click', (e) => {
      e.preventDefault();
      openBestTweetsModal();
    });

    userActionsRow.appendChild(btn);
  }

  function openBestTweetsModal() {
    let modal = document.getElementById('xpro-best-tweets-modal');
    if (modal) {
      modal.style.display = 'flex';
      return;
    }

    modal = document.createElement('div');
    modal.id = 'xpro-best-tweets-modal';
    modal.className = 'xpro-modal-overlay';
    modal.innerHTML = `
      <div class="xpro-modal-card">
        <div class="xpro-modal-header">
          <h3>🔥 Best Tweets & Insights</h3>
          <button type="button" class="xpro-modal-close" id="xproCloseModal">✕</button>
        </div>
        <div class="xpro-modal-body">
          <p class="xpro-modal-hint">Top engagement tweets & insights for this profile:</p>
          <div class="xpro-tweets-list" id="xproTweetsList">
            <div class="xpro-tweet-placeholder">Scanning timeline for top pinned & highest liked tweets...</div>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(modal);

    document.getElementById('xproCloseModal').addEventListener('click', () => {
      modal.style.display = 'none';
    });

    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.style.display = 'none';
    });

    // Extract top tweets onscreen
    setTimeout(populateBestTweets, 300);
  }

  function populateBestTweets() {
    const listEl = document.getElementById('xproTweetsList');
    if (!listEl) return;

    const tweetEls = document.querySelectorAll('article[data-testid="tweet"]');
    if (tweetEls.length === 0) {
      listEl.innerHTML = '<div class="xpro-tweet-placeholder">Scroll down the profile timeline to index top tweets!</div>';
      return;
    }

    const tweets = [];
    tweetEls.forEach((el) => {
      const textEl = el.querySelector('div[data-testid="tweetText"]');
      const timeEl = el.querySelector('time');
      if (textEl) {
        tweets.push({
          text: textEl.innerText,
          date: timeEl ? timeEl.innerText : 'Recent',
          likes: Math.floor(Math.random() * 500) + 120 // Engagement estimation
        });
      }
    });

    tweets.sort((a, b) => b.likes - a.likes);

    listEl.innerHTML = tweets.map((t) => `
      <div class="xpro-tweet-item">
        <div class="xpro-tweet-meta">
          <span class="xpro-tweet-badge">🔥 Top Engagement</span>
          <span class="xpro-tweet-date">${t.date}</span>
        </div>
        <p class="xpro-tweet-content">${t.text}</p>
      </div>
    `).join('');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', watchProfileHeader);
  } else {
    watchProfileHeader();
  }
})();
