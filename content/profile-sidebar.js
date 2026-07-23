(function (root, factory) {
  const api = factory();
  root.XProBestTweets = Object.assign(root.XProBestTweets || {}, api);

  if (root.document && root.XPro && typeof root.XPro.registerFeature === 'function') {
    root.XPro.registerFeature(api.createBestTweetsFeature(root.document));
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const PROFILE_ACTIONS_SELECTOR = '[data-testid="userActions"]';
  const PROFILE_ACTION_CONTROL_SELECTOR = 'button, [role="button"]';
  const TWEET_SELECTOR = 'article[data-testid="tweet"]';
  const METRIC_SELECTORS = Object.freeze({
    replies: ['[data-testid="reply"]'],
    reposts: ['[data-testid="retweet"]', '[data-testid="unretweet"]'],
    likes: ['[data-testid="like"]', '[data-testid="unlike"]'],
    bookmarks: ['[data-testid="bookmark"]', '[data-testid="removeBookmark"]'],
    views: ['a[href*="/analytics"]']
  });
  const METRIC_ICON_PATHS = Object.freeze({
    replies: 'M1.75 10c0-4.42 3.58-8 8-8h4.37c4.49 0 8.13 3.64 8.13 8.13 0 2.96-1.61 5.68-4.2 7.11l-7.16 3.96c-1.19.66-2.66-.2-2.66-1.56v-1.87h-.48C4.33 17.77 1.75 14.28 1.75 10zm8-5.5A5.5 5.5 0 0 0 4.25 10c0 2.42 1.99 5.27 3.5 5.27h2.98v3.46l6.11-3.38a5.64 5.64 0 0 0 2.91-4.93v-.29a5.63 5.63 0 0 0-5.63-5.63H9.75z',
    reposts: 'M4.5 3.88 8.93 8.31 7.52 9.72 5.5 7.71v8.79c0 .69.56 1.25 1.25 1.25H12v2H6.75A3.25 3.25 0 0 1 3.5 16.5V7.71L1.48 9.72.07 8.31 4.5 3.88zm15 16.24-4.43-4.43 1.41-1.41 2.02 2.01V7.5c0-.69-.56-1.25-1.25-1.25H12v-2h5.25A3.25 3.25 0 0 1 20.5 7.5v8.79l2.02-2.01 1.41 1.41-4.43 4.43z',
    likes: 'M16.7 5.5c-1.22 0-2.18.56-2.7 1.31-.52-.75-1.47-1.31-2.69-1.31A3.73 3.73 0 0 0 7.5 9.24c0 2.52 2.14 4.52 6.5 8.26 4.36-3.74 6.5-5.74 6.5-8.26A3.73 3.73 0 0 0 16.7 5.5zM14 20.13l-.66-.57C8.64 15.53 5 12.41 5 9.24A6.22 6.22 0 0 1 11.31 3c1.04 0 1.98.31 2.69.86A4.35 4.35 0 0 1 16.7 3 6.22 6.22 0 0 1 23 9.24c0 3.17-3.64 6.29-8.34 10.32l-.66.57z',
    bookmarks: 'M4 4.5A2.5 2.5 0 0 1 6.5 2h11A2.5 2.5 0 0 1 20 4.5v17.44l-8-5.33-8 5.33V4.5zm2.5 0v12.77l5.5-3.66 5.5 3.66V4.5h-11z',
    views: 'M8.75 21H4.25V10.75h4.5V21zm5.5 0h-4.5V3h4.5v18zm5.5 0h-4.5V7.5h4.5V21z'
  });

  function resolveProfileActionsRow(actionAnchor) {
    if (!actionAnchor) return null;

    let candidate = actionAnchor.parentElement;
    for (let depth = 0; candidate && depth < 6; depth += 1) {
      if (typeof candidate.querySelectorAll === 'function') {
        const controls = candidate.querySelectorAll(PROFILE_ACTION_CONTROL_SELECTOR);
        const containsTweet = typeof candidate.querySelector === 'function'
          ? candidate.querySelector(TWEET_SELECTOR)
          : null;
        if (controls.length >= 2 && controls.length <= 8 && !containsTweet) return candidate;
      }
      candidate = candidate.parentElement;
    }

    return actionAnchor.parentElement || null;
  }

  function calculateVerticalCenterOffset(referenceRect, targetRect) {
    if (!referenceRect || !targetRect) return 0;
    const referenceCenter = Number(referenceRect.top) + Number(referenceRect.height) / 2;
    const targetCenter = Number(targetRect.top) + Number(targetRect.height) / 2;
    if (!Number.isFinite(referenceCenter) || !Number.isFinite(targetCenter)) return 0;
    return Math.round(referenceCenter - targetCenter);
  }

  function themeFromBackgroundColor(value) {
    const channels = String(value || '').match(/[\d.]+/g)?.slice(0, 3).map(Number);
    if (!channels || channels.length < 3 || channels.some((channel) => !Number.isFinite(channel))) return 'dark';
    const [red, green, blue] = channels;
    const luminance = red * 0.299 + green * 0.587 + blue * 0.114;
    if (luminance > 170) return 'light';
    if (blue - red >= 10 && green - red >= 5) return 'dim';
    return 'dark';
  }

  function parseMetricValue(value) {
    const source = String(value || '').replace(/[\u00a0\u202f]/g, ' ').trim();
    const compactMatch = source.match(/(\d[\d\s.,]*?)\s*([kmbt]|万|億|亿)(?!\p{L})/iu);
    const match = compactMatch || source.match(/(\d[\d\s.,]*)/);
    if (!match) return 0;

    const suffix = (match[2] || '').toLowerCase();
    let numberPart = match[1].replace(/\s+/g, '');
    let numericValue = 0;

    if (suffix) {
      const lastComma = numberPart.lastIndexOf(',');
      const lastDot = numberPart.lastIndexOf('.');
      const decimalIndex = Math.max(lastComma, lastDot);
      if (decimalIndex >= 0) {
        const integerPart = numberPart.slice(0, decimalIndex).replace(/[.,]/g, '');
        const decimalPart = numberPart.slice(decimalIndex + 1).replace(/[.,]/g, '');
        numberPart = `${integerPart}.${decimalPart}`;
      }
      numericValue = Number.parseFloat(numberPart) || 0;
    } else {
      numericValue = Number.parseInt(numberPart.replace(/[.,]/g, ''), 10) || 0;
    }

    const multipliers = {
      k: 1_000,
      m: 1_000_000,
      b: 1_000_000_000,
      t: 1_000_000_000_000,
      '万': 10_000,
      '億': 100_000_000,
      '亿': 100_000_000
    };
    return Math.max(0, Math.round(numericValue * (multipliers[suffix] || 1)));
  }

  function readMetricElement(element) {
    if (!element) return 0;
    const candidates = [
      typeof element.getAttribute === 'function' ? element.getAttribute('aria-label') : '',
      typeof element.getAttribute === 'function' ? element.getAttribute('title') : '',
      element.innerText,
      element.textContent
    ];

    for (const candidate of candidates) {
      const value = parseMetricValue(candidate);
      if (value > 0) return value;
    }
    return 0;
  }

  function readMetric(article, selectors) {
    for (const selector of selectors) {
      const element = article.querySelector(selector);
      if (element) return readMetricElement(element);
    }
    return 0;
  }

  function getCanonicalTweetUrl(article, baseUrl) {
    const timeElement = article.querySelector('time');
    const timeLink = timeElement && typeof timeElement.closest === 'function'
      ? timeElement.closest('a[href*="/status/"]')
      : null;
    const fallbackLink = article.querySelector('a[href*="/status/"]');
    const link = timeLink || fallbackLink;
    const href = link && typeof link.getAttribute === 'function' ? link.getAttribute('href') : '';
    if (!href) return '';

    try {
      const url = new URL(href, baseUrl || 'https://x.com');
      url.search = '';
      url.hash = '';
      return url.href;
    } catch (_) {
      return '';
    }
  }

  function isPromotedTweet(article) {
    if (article.classList && article.classList.contains('xpro-focus-hidden-promoted')) return true;
    if (article.querySelector('[data-testid="placementTracking"]')) return true;
    return Boolean(
      typeof article.closest === 'function' &&
      article.closest('[data-testid="placementTracking"], .xpro-focus-hidden-promoted')
    );
  }

  function scoreTweet(tweet) {
    const metrics = tweet.metrics || {};
    const engagement =
      (metrics.likes || 0) +
      (metrics.reposts || 0) * 2 +
      (metrics.replies || 0) * 1.5 +
      (metrics.bookmarks || 0) * 2;
    const viewSignal = Math.log10((metrics.views || 0) + 1) * 10;
    return Math.round((engagement + viewSignal) * 100) / 100;
  }

  function parseTweetArticle(article, baseUrl) {
    if (!article || isPromotedTweet(article)) return null;

    const textElement = article.querySelector('[data-testid="tweetText"]');
    const timeElement = article.querySelector('time');
    const authorElement = article.querySelector('[data-testid="User-Name"]');
    const text = textElement ? String(textElement.innerText || textElement.textContent || '').trim() : '';
    const url = getCanonicalTweetUrl(article, baseUrl);
    if (!text || !url) return null;

    const authorText = authorElement
      ? String(authorElement.innerText || authorElement.textContent || '').trim()
      : '';
    const authorLines = authorText
          .split('\n')
          .map((line) => line.trim())
          .filter(Boolean);
    const handleMatch = authorText.match(/@[a-z0-9_]{1,15}/i);
    const authorHandle = handleMatch?.[0] || authorLines.find((line) => line.startsWith('@')) || '';
    const nameBeforeHandle = handleMatch
      ? authorText.slice(0, handleMatch.index).split('\n')[0].trim()
      : '';
    const metrics = {};
    for (const [name, selectors] of Object.entries(METRIC_SELECTORS)) {
      metrics[name] = readMetric(article, selectors);
    }

    const tweet = {
      id: url.match(/\/status\/(\d+)/)?.[1] || url,
      url,
      text,
      authorName: nameBeforeHandle || authorLines.find((line) => !line.startsWith('@') && line !== '·') || '',
      authorHandle,
      timestamp: timeElement && typeof timeElement.getAttribute === 'function'
        ? timeElement.getAttribute('datetime') || ''
        : '',
      displayDate: timeElement ? String(timeElement.innerText || timeElement.textContent || '').trim() : '',
      metrics
    };
    tweet.score = scoreTweet(tweet);
    return tweet;
  }

  function rankTweets(articles, baseUrl, limit) {
    const byUrl = new Map();
    for (const article of articles || []) {
      const tweet = parseTweetArticle(article, baseUrl);
      if (!tweet) continue;
      const existing = byUrl.get(tweet.url);
      if (!existing || tweet.score > existing.score) byUrl.set(tweet.url, tweet);
    }

    return [...byUrl.values()]
      .sort((left, right) => {
        if (right.score !== left.score) return right.score - left.score;
        const timeDifference = Date.parse(right.timestamp || 0) - Date.parse(left.timestamp || 0);
        if (Number.isFinite(timeDifference) && timeDifference !== 0) return timeDifference;
        return left.url.localeCompare(right.url);
      })
      .slice(0, limit || 10);
  }

  function formatMetric(value) {
    return new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 }).format(value || 0);
  }

  function createBestTweetsFeature(documentRef) {
    let stopObserving = null;
    let lastTriggerButton = null;

    function createElement(tagName, className, text) {
      const element = documentRef.createElement(tagName);
      if (className) element.className = className;
      if (text !== undefined) element.textContent = text;
      return element;
    }

    function createIcon(pathData, className, size) {
      const icon = documentRef.createElementNS('http://www.w3.org/2000/svg', 'svg');
      icon.setAttribute('viewBox', '0 0 24 24');
      icon.setAttribute('width', String(size || 18));
      icon.setAttribute('height', String(size || 18));
      icon.setAttribute('aria-hidden', 'true');
      if (className) icon.setAttribute('class', className);
      const path = documentRef.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', pathData);
      path.setAttribute('fill', 'currentColor');
      icon.appendChild(path);
      return icon;
    }

    function detectDocumentTheme() {
      const view = documentRef.defaultView;
      if (!view || typeof view.getComputedStyle !== 'function') return 'dark';
      const bodyColor = view.getComputedStyle(documentRef.body).backgroundColor;
      const rootColor = view.getComputedStyle(documentRef.documentElement).backgroundColor;
      return themeFromBackgroundColor(bodyColor === 'rgba(0, 0, 0, 0)' ? rootColor : bodyColor);
    }

    function injectBestTweetsButton(actionAnchor) {
      const userActionsRow = resolveProfileActionsRow(actionAnchor);
      if (!userActionsRow || userActionsRow.dataset.xproBestBtn) return;
      userActionsRow.dataset.xproBestBtn = 'true';

      const button = createElement('button', 'xpro-native-pill-btn xpro-best-tweets-btn');
      button.type = 'button';
      button.setAttribute('aria-label', 'Mở bài viết nổi bật từ các bài đã tải');
      button.append(
        createIcon(METRIC_ICON_PATHS.views, 'xpro-best-tweets-button-icon', 16),
        createElement('span', '', 'Bài nổi bật')
      );
      button.addEventListener('click', (event) => {
        event.preventDefault();
        openBestTweetsModal(button);
      });

      const wrapper = createElement('div', 'xpro-best-tweets-btn-wrapper');
      if (typeof actionAnchor.getBoundingClientRect === 'function') {
        const nativeHeight = Math.round(actionAnchor.getBoundingClientRect().height);
        if (nativeHeight > 0) {
          wrapper.style.setProperty('--xpro-profile-action-height', `${nativeHeight}px`);
        }
      }
      const nativeStyle = documentRef.defaultView?.getComputedStyle?.(actionAnchor);
      if (nativeStyle) {
        wrapper.style.setProperty('--xpro-profile-action-color', nativeStyle.color);
        wrapper.style.setProperty('--xpro-profile-action-border', nativeStyle.borderTopColor);
      }
      wrapper.appendChild(button);
      userActionsRow.appendChild(wrapper);

      const requestFrame = documentRef.defaultView?.requestAnimationFrame?.bind(documentRef.defaultView);
      if (requestFrame && typeof actionAnchor.getBoundingClientRect === 'function') {
        requestFrame(() => {
          if (!wrapper.isConnected) return;
          const offset = calculateVerticalCenterOffset(
            actionAnchor.getBoundingClientRect(),
            wrapper.getBoundingClientRect()
          );
          wrapper.style.setProperty('--xpro-profile-action-offset-y', `${offset}px`);
        });
      }
    }

    function closeBestTweetsModal() {
      const modal = documentRef.getElementById('xpro-best-tweets-modal');
      if (!modal || modal.hidden) return;
      modal.hidden = true;
      modal.setAttribute('aria-hidden', 'true');
      documentRef.removeEventListener('keydown', handleModalKeydown);
      if (lastTriggerButton?.isConnected) lastTriggerButton.focus({ preventScroll: true });
    }

    function handleModalKeydown(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeBestTweetsModal();
        return;
      }
      if (event.key !== 'Tab') return;
      const modal = documentRef.getElementById('xpro-best-tweets-modal');
      const focusable = modal ? [...modal.querySelectorAll('button, a[href]')] : [];
      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && documentRef.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && documentRef.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    function buildModal() {
      const modal = createElement('div', 'xpro-modal-overlay');
      modal.id = 'xpro-best-tweets-modal';
      modal.hidden = true;
      modal.setAttribute('aria-hidden', 'true');

      const dialog = createElement('section', 'xpro-modal-card');
      dialog.setAttribute('role', 'dialog');
      dialog.setAttribute('aria-modal', 'true');
      dialog.setAttribute('aria-labelledby', 'xproBestTweetsTitle');
      dialog.tabIndex = -1;

      const header = createElement('header', 'xpro-modal-header');
      const closeButton = createElement('button', 'xpro-modal-close');
      closeButton.type = 'button';
      closeButton.setAttribute('aria-label', 'Đóng bài viết nổi bật');
      closeButton.appendChild(createIcon('M5.54 4.46 12 10.93l6.46-6.47 1.08 1.08L13.07 12l6.47 6.46-1.08 1.08L12 13.07l-6.46 6.47-1.08-1.08L10.93 12 4.46 5.54l1.08-1.08z', '', 20));
      const title = createElement('h2', 'xpro-modal-title', 'Bài viết nổi bật');
      title.id = 'xproBestTweetsTitle';
      header.append(closeButton, title);

      const body = createElement('div', 'xpro-modal-body');
      body.append(
        createElement('p', 'xpro-modal-subtitle', 'Xếp hạng theo tương tác từ các bài đang được tải trên hồ sơ này.'),
        createElement('div', 'xpro-tweets-list')
      );
      dialog.append(header, body);
      modal.appendChild(dialog);

      closeButton.addEventListener('click', closeBestTweetsModal);
      modal.addEventListener('click', (event) => {
        if (event.target === modal) closeBestTweetsModal();
      });
      documentRef.body.appendChild(modal);
      return modal;
    }

    function renderTweetCard(tweet, rank) {
      const card = createElement('a', 'xpro-tweet-item');
      card.href = tweet.url;
      card.target = '_blank';
      card.rel = 'noreferrer';
      card.setAttribute('aria-label', `Mở bài viết nổi bật số ${rank}`);

      const meta = createElement('div', 'xpro-tweet-meta');
      const author = createElement('div', 'xpro-tweet-author');
      author.appendChild(createElement('span', 'xpro-tweet-author-name', tweet.authorName || 'Bài viết'));
      if (tweet.authorHandle) author.appendChild(createElement('span', 'xpro-tweet-handle', tweet.authorHandle));
      if (tweet.displayDate) {
        author.append(
          createElement('span', 'xpro-tweet-separator', '·'),
          createElement('span', 'xpro-tweet-date', tweet.displayDate)
        );
      }
      meta.append(author, createElement('span', 'xpro-tweet-rank', `Top ${rank}`));
      card.append(meta, createElement('p', 'xpro-tweet-content', tweet.text));

      const stats = createElement('div', 'xpro-tweet-stats');
      const metricLabels = [
        ['replies', 'lượt trả lời'],
        ['reposts', 'lượt đăng lại'],
        ['likes', 'lượt thích'],
        ['bookmarks', 'lượt lưu'],
        ['views', 'lượt xem']
      ];
      for (const [key, label] of metricLabels) {
        const value = tweet.metrics[key];
        if (value <= 0) continue;
        const metric = createElement('span', 'xpro-tweet-stat');
        metric.setAttribute('aria-label', `${formatMetric(value)} ${label}`);
        metric.append(
          createIcon(METRIC_ICON_PATHS[key], 'xpro-tweet-stat-icon', 18),
          createElement('span', '', formatMetric(value))
        );
        stats.appendChild(metric);
      }
      card.appendChild(stats);
      return card;
    }

    function populateBestTweets(modal) {
      const list = modal.querySelector('.xpro-tweets-list');
      const baseUrl = documentRef.location ? documentRef.location.origin : 'https://x.com';
      const tweets = rankTweets(documentRef.querySelectorAll(TWEET_SELECTOR), baseUrl, 10);
      list.replaceChildren();

      if (tweets.length === 0) {
        list.appendChild(createElement(
          'div',
          'xpro-tweet-placeholder',
          'Chưa có đủ bài viết đã tải để xếp hạng. Hãy cuộn hồ sơ rồi mở lại.'
        ));
        return;
      }

      tweets.forEach((tweet, index) => list.appendChild(renderTweetCard(tweet, index + 1)));
    }

    function renderModalState(modal, message, state) {
      const list = modal.querySelector('.xpro-tweets-list');
      list.replaceChildren(createElement('div', `xpro-tweet-placeholder is-${state}`, message));
    }

    function openBestTweetsModal(triggerButton) {
      const modal = documentRef.getElementById('xpro-best-tweets-modal') || buildModal();
      lastTriggerButton = triggerButton || documentRef.activeElement;
      modal.dataset.xproTheme = detectDocumentTheme();
      modal.hidden = false;
      modal.setAttribute('aria-hidden', 'false');
      renderModalState(modal, 'Đang đọc các bài viết đã tải…', 'loading');
      documentRef.removeEventListener('keydown', handleModalKeydown);
      documentRef.addEventListener('keydown', handleModalKeydown);
      const requestFrame = documentRef.defaultView?.requestAnimationFrame?.bind(documentRef.defaultView) || ((callback) => callback());
      requestFrame(() => {
        try {
          populateBestTweets(modal);
        } catch (error) {
          console.error('[X-Pro Studio] Could not rank loaded profile posts:', error);
          renderModalState(modal, 'Không thể đọc các bài viết trên hồ sơ này. Hãy tải lại trang rồi thử lại.', 'error');
        }
        modal.querySelector('.xpro-modal-card')?.focus();
      });
    }

    return {
      id: 'best-tweets',
      isEnabled: (config) => Boolean(config.enableBestTweetsSidebar),
      start(context) {
        stopObserving = context.dom.observe(PROFILE_ACTIONS_SELECTOR, injectBestTweetsButton, {
          rescanOnMutation: true
        });

        return () => {
          if (stopObserving) stopObserving();
          stopObserving = null;
          documentRef.removeEventListener('keydown', handleModalKeydown);
          documentRef.querySelectorAll('.xpro-best-tweets-btn-wrapper').forEach((node) => node.remove());
          documentRef.getElementById('xpro-best-tweets-modal')?.remove();
          documentRef.querySelectorAll('[data-xpro-best-btn]').forEach((node) => {
            delete node.dataset.xproBestBtn;
          });
        };
      }
    };
  }

  return {
    METRIC_SELECTORS,
    METRIC_ICON_PATHS,
    resolveProfileActionsRow,
    calculateVerticalCenterOffset,
    themeFromBackgroundColor,
    parseMetricValue,
    readMetricElement,
    getCanonicalTweetUrl,
    isPromotedTweet,
    scoreTweet,
    parseTweetArticle,
    rankTweets,
    formatMetric,
    createBestTweetsFeature
  };
});
