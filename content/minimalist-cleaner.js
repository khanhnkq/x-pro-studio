(function (root, factory) {
  const api = factory();
  root.XProFocus = Object.assign(root.XProFocus || {}, api);

  if (root.document && root.XPro && typeof root.XPro.registerFeature === 'function') {
    root.XPro.registerFeature(api.createFocusFeature(root.document));
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const ARTICLE_SELECTOR = 'article[data-testid="tweet"]';
  const PROMOTED_CLASS = 'xpro-focus-hidden-promoted';
  const PROMOTED_MEDIA_CLASS = 'xpro-focus-hidden-promoted-media';
  const SIDEBAR_CLASS = 'xpro-focus-hide-sidebar';
  const VIEWS_CLASS = 'xpro-focus-hide-views';
  const STYLE_ID = 'xpro-focus-mode-styles';
  const ROW_HEIGHT_PROPERTY = '--xpro-focus-row-height';

  const PROMOTION_LABELS = new Set([
    'ad',
    'promoted',
    'sponsored',
    'quang cao',
    'duoc quang ba',
    'duoc quang cao',
    'gesponsert',
    'sponsorise',
    'patrocinado',
    'promocionado',
    'реклама',
    '広告',
    'プロモーション',
    '推广',
    '推廣',
    '프로모션'
  ]);

  const PROMOTION_PREFIXES = [
    'promoted by ',
    'sponsored by ',
    'quang cao boi ',
    'duoc quang ba boi ',
    'duoc quang cao boi '
  ];

  function normalizeLabel(value) {
    return String(value || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .normalize('NFC')
      .toLowerCase()
      .replace(/đ/g, 'd')
      .replace(/[·•:|]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function isPromotionLabel(value) {
    const label = normalizeLabel(value);
    if (!label || label.length > 80) return false;
    if (PROMOTION_LABELS.has(label)) return true;
    return PROMOTION_PREFIXES.some((prefix) => label.startsWith(prefix));
  }

  function isPromotedArticle(article) {
    if (!article || typeof article.querySelector !== 'function') return false;
    if (article.querySelector('[data-testid="placementTracking"]')) return true;
    if (typeof article.closest === 'function' && article.closest('[data-testid="placementTracking"]')) return true;

    const candidates = article.querySelectorAll([
      '[aria-label]',
      '[data-testid="socialContext"]',
      '[data-testid="placementTracking"] span',
      'div[dir="ltr"] > span'
    ].join(', '));

    return [...candidates].some((candidate) => {
      if (typeof candidate.closest === 'function' && candidate.closest('[data-testid="tweetText"]')) return false;
      const label = typeof candidate.getAttribute === 'function' ? candidate.getAttribute('aria-label') : '';
      return isPromotionLabel(label) || isPromotionLabel(candidate.textContent);
    });
  }

  function getPromotedContainer(article) {
    if (!article || typeof article.closest !== 'function') return article;
    return article.closest('div[data-testid="cellInnerOneOrMore"]') || article;
  }

  function getArticleIdentity(article) {
    if (!article || typeof article.querySelector !== 'function') return '';
    const statusLink = article.querySelector('a[href*="/status/"]');
    if (!statusLink || typeof statusLink.getAttribute !== 'function') return '';
    return String(statusLink.getAttribute('href') || '').split('?')[0];
  }

  function createFocusStyles() {
    return `
      .${PROMOTED_CLASS} {
        position: relative !important;
        height: var(${ROW_HEIGHT_PROPERTY}) !important;
        min-height: var(${ROW_HEIGHT_PROPERTY}) !important;
        overflow: hidden !important;
        contain: layout paint !important;
      }

      .${PROMOTED_CLASS} * {
        visibility: hidden !important;
        pointer-events: none !important;
      }

      .${PROMOTED_MEDIA_CLASS} {
        display: none !important;
        visibility: hidden !important;
        pointer-events: none !important;
      }

      .${PROMOTED_CLASS}::after {
        content: "Promoted post hidden by X-Pro Studio" !important;
        position: absolute !important;
        inset: 0 !important;
        display: flex !important;
        align-items: center !important;
        justify-content: center !important;
        visibility: visible !important;
        color: rgb(113, 118, 123) !important;
        font: 400 13px/18px 'TwitterChirp', -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif !important;
        pointer-events: none !important;
      }

      html.${SIDEBAR_CLASS} [data-testid="sidebarColumn"] {
        display: none !important;
      }

      html.${VIEWS_CLASS} article[data-testid="tweet"] a[href*="/analytics"] {
        display: none !important;
      }
    `;
  }

  function createFocusFeature(documentRef) {
    let settings = {};
    let styleElement = null;
    let stopObserving = null;
    let hiddenRecords = new WeakMap();
    const mediaOwners = new WeakMap();
    const trackedMedia = new Set();

    function ensureStyles() {
      styleElement = documentRef.getElementById(STYLE_ID) || documentRef.createElement('style');
      styleElement.id = STYLE_ID;
      styleElement.textContent = createFocusStyles();
      if (!styleElement.isConnected) {
        (documentRef.head || documentRef.documentElement).appendChild(styleElement);
      }
    }

    function setRootClass(className, enabled) {
      documentRef.documentElement.classList.toggle(className, Boolean(enabled));
    }

    function restoreMediaForContainer(container) {
      for (const media of [...trackedMedia]) {
        if (mediaOwners.get(media) !== container) continue;
        media.classList.remove(PROMOTED_MEDIA_CLASS);
        mediaOwners.delete(media);
        trackedMedia.delete(media);
      }
    }

    function clearPromotedContainer(container) {
      container.classList.remove(PROMOTED_CLASS);
      container.style.removeProperty(ROW_HEIGHT_PROPERTY);
      hiddenRecords.delete(container);
      restoreMediaForContainer(container);
    }

    function clearPromotedMarkers() {
      documentRef.querySelectorAll(`.${PROMOTED_CLASS}`).forEach(clearPromotedContainer);
      hiddenRecords = new WeakMap();
      for (const media of [...trackedMedia]) {
        media.classList.remove(PROMOTED_MEDIA_CLASS);
        mediaOwners.delete(media);
        trackedMedia.delete(media);
      }
    }

    function suppressArticleMedia(article, container) {
      if (!article || typeof article.querySelectorAll !== 'function') return;
      article.querySelectorAll('video, audio').forEach((media) => {
        mediaOwners.set(media, container);
        trackedMedia.add(media);
        media.classList.add(PROMOTED_MEDIA_CLASS);
        if (typeof media.pause === 'function') media.pause();
      });
    }

    function matchesHiddenRecord(record, article, identity) {
      if (!record) return false;
      if (identity && record.identity) return identity === record.identity;
      if (identity && !record.identity) return false;
      return record.article === article;
    }

    function inspectArticle(article) {
      const container = getPromotedContainer(article);
      if (!container) return;
      const identity = getArticleIdentity(article);
      const detectedNow = isPromotedArticle(article);
      const existingRecord = hiddenRecords.get(container);
      const stillSamePromotedPost = matchesHiddenRecord(existingRecord, article, identity);
      const shouldHide = Boolean(settings.hidePromotedAds && (detectedNow || stillSamePromotedPost));

      if (shouldHide) {
        if (detectedNow) hiddenRecords.set(container, { article, identity });
        if (!container.classList.contains(PROMOTED_CLASS)) {
          const rect = typeof container.getBoundingClientRect === 'function'
            ? container.getBoundingClientRect()
            : { height: 0 };
          const measuredHeight = Math.max(1, Math.ceil(rect.height || article.scrollHeight || 1));
          container.style.setProperty(ROW_HEIGHT_PROPERTY, `${measuredHeight}px`);
          container.classList.add(PROMOTED_CLASS);
        }
        suppressArticleMedia(article, container);
      } else if (container.classList.contains(PROMOTED_CLASS)) {
        clearPromotedContainer(container);
      }
    }

    function handleMediaPlay(event) {
      if (!settings.hidePromotedAds) return;
      const media = event.target;
      let container = mediaOwners.get(media);

      if (!container && typeof media.closest === 'function') {
        const article = media.closest(ARTICLE_SELECTOR);
        if (article) {
          inspectArticle(article);
          container = mediaOwners.get(media);
        }
      }

      if (!container || !container.classList.contains(PROMOTED_CLASS)) return;
      media.classList.add(PROMOTED_MEDIA_CLASS);
      if (typeof media.pause === 'function') media.pause();
    }

    function refreshArticles() {
      if (!settings.hidePromotedAds) {
        clearPromotedMarkers();
        return;
      }
      documentRef.querySelectorAll(ARTICLE_SELECTOR).forEach(inspectArticle);
    }

    function applySettings(config) {
      settings = { ...config };
      setRootClass(SIDEBAR_CLASS, settings.hideRightSidebar);
      setRootClass(VIEWS_CLASS, settings.hideViewCounts);
      refreshArticles();
    }

    return {
      id: 'minimalist-cleaner',
      start(context) {
        ensureStyles();
        applySettings(context.config);
        stopObserving = context.dom.observe(ARTICLE_SELECTOR, inspectArticle, {
          rescanOnMutation: true
        });
        if (typeof documentRef.addEventListener === 'function') {
          documentRef.addEventListener('play', handleMediaPlay, true);
        }

        return () => {
          if (stopObserving) stopObserving();
          stopObserving = null;
          if (typeof documentRef.removeEventListener === 'function') {
            documentRef.removeEventListener('play', handleMediaPlay, true);
          }
          clearPromotedMarkers();
          setRootClass(SIDEBAR_CLASS, false);
          setRootClass(VIEWS_CLASS, false);
          if (styleElement) styleElement.remove();
          styleElement = null;
        };
      },
      onConfigChange(config) {
        applySettings(config);
      }
    };
  }

  return {
    ARTICLE_SELECTOR,
    PROMOTED_CLASS,
    PROMOTED_MEDIA_CLASS,
    SIDEBAR_CLASS,
    VIEWS_CLASS,
    ROW_HEIGHT_PROPERTY,
    normalizeLabel,
    isPromotionLabel,
    isPromotedArticle,
    getArticleIdentity,
    createFocusStyles,
    createFocusFeature
  };
});
