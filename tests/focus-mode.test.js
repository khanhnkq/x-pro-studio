const assert = require('node:assert/strict');
const test = require('node:test');

const {
  isPromotionLabel,
  isPromotedArticle,
  createFocusStyles,
  createFocusFeature,
  PROMOTED_CLASS,
  PROMOTED_MEDIA_CLASS,
  SIDEBAR_CLASS,
  VIEWS_CLASS,
  ROW_HEIGHT_PROPERTY
} = require('../content/minimalist-cleaner.js');

function createClassList() {
  const values = new Set();
  return {
    add(value) { values.add(value); },
    remove(value) { values.delete(value); },
    toggle(value, force) {
      if (force) values.add(value);
      else values.delete(value);
    },
    contains(value) { return values.has(value); }
  };
}

function createCandidate({ text = '', ariaLabel = '', insideTweetText = false } = {}) {
  return {
    textContent: text,
    getAttribute(name) {
      return name === 'aria-label' ? ariaLabel : null;
    },
    closest(selector) {
      return selector === '[data-testid="tweetText"]' && insideTweetText ? {} : null;
    }
  };
}

function createArticle({ placement = false, candidates = [], wrappedPlacement = false, statusHref = '', media = [] } = {}) {
  return {
    _placement: placement,
    querySelector(selector) {
      if (selector === '[data-testid="placementTracking"]') return this._placement ? {} : null;
      if (selector === 'a[href*="/status/"]' && statusHref) {
        return { getAttribute: () => statusHref };
      }
      return null;
    },
    querySelectorAll(selector) {
      if (selector === 'video, audio') return media;
      return candidates;
    },
    closest(selector) {
      return selector === '[data-testid="placementTracking"]' && wrappedPlacement ? {} : null;
    }
  };
}

test('recognizes promoted labels across supported locales', () => {
  for (const label of [
    'Promoted',
    'Promoted by Example',
    'Được quảng bá',
    'Quảng cáo',
    'Gesponsert',
    'Sponsorisé',
    '広告',
    '推广',
    '프로모션'
  ]) {
    assert.equal(isPromotionLabel(label), true, label);
  }
});

test('does not classify ordinary text as a promotion label', () => {
  for (const label of [
    'I promoted this release yesterday',
    'A thoughtful post about advertising',
    'Product launch',
    'Read more'
  ]) {
    assert.equal(isPromotionLabel(label), false, label);
  }
});

test('detects stable placement tracking markers', () => {
  assert.equal(isPromotedArticle(createArticle({ placement: true })), true);
  assert.equal(isPromotedArticle(createArticle({ wrappedPlacement: true })), true);
});

test('ignores the word Promoted when it is part of tweet content', () => {
  const article = createArticle({
    candidates: [createCandidate({ text: 'Promoted', insideTweetText: true })]
  });
  assert.equal(isPromotedArticle(article), false);
});

test('detects accessible promotion labels outside tweet content', () => {
  const article = createArticle({
    candidates: [createCandidate({ ariaLabel: 'Sponsored by Acme' })]
  });
  assert.equal(isPromotedArticle(article), true);
});

test('focus CSS uses stable structural selectors for sidebar and views', () => {
  const css = createFocusStyles();
  assert.match(css, /data-testid="sidebarColumn"/);
  assert.match(css, /href\*="\/analytics"/);
  assert.match(css, /--xpro-focus-row-height/);
  assert.match(css, new RegExp(`\\.${PROMOTED_CLASS} \\*`));
  assert.match(css, new RegExp(`\\.${PROMOTED_MEDIA_CLASS}`));
  assert.doesNotMatch(css, new RegExp(`\\.${PROMOTED_CLASS}\\s*\\{[^}]*display:\\s*none`, 's'));
  assert.doesNotMatch(css, /Who to follow|Trending|What’s happening/);
});

test('feature lifecycle applies and immediately cleans every focus rule', () => {
  const rootClasses = createClassList();
  const promotedClasses = createClassList();
  const mediaClasses = createClassList();
  let pauseCount = 0;
  const media = {
    classList: mediaClasses,
    pause() { pauseCount += 1; }
  };
  const styleValues = new Map();
  const promotedContainer = {
    classList: promotedClasses,
    style: {
      setProperty(name, value) { styleValues.set(name, value); },
      removeProperty(name) { styleValues.delete(name); }
    },
    getBoundingClientRect() { return { height: 240 }; }
  };
  const promotedArticle = createArticle({ placement: true, media: [media] });
  promotedArticle.closest = (selector) => (
    selector === 'div[data-testid="cellInnerOneOrMore"]' ? promotedContainer : null
  );

  let styleElement = null;
  let observedArticle = null;
  const eventListeners = new Map();
  const documentRef = {
    documentElement: { classList: rootClasses },
    head: {
      appendChild(node) { node.isConnected = true; }
    },
    getElementById() { return null; },
    addEventListener(type, listener) { eventListeners.set(type, listener); },
    removeEventListener(type, listener) {
      if (eventListeners.get(type) === listener) eventListeners.delete(type);
    },
    createElement() {
      styleElement = {
        id: '',
        textContent: '',
        isConnected: false,
        removed: false,
        remove() { this.removed = true; }
      };
      return styleElement;
    },
    querySelectorAll(selector) {
      if (selector === 'article[data-testid="tweet"]') return [promotedArticle];
      if (selector === `.${PROMOTED_CLASS}`) {
        return promotedClasses.contains(PROMOTED_CLASS) ? [promotedContainer] : [];
      }
      return [];
    }
  };

  let stopped = false;
  const feature = createFocusFeature(documentRef);
  const cleanup = feature.start({
    config: { hidePromotedAds: true, hideRightSidebar: true, hideViewCounts: true },
    dom: {
      observe(selector, handler) {
        observedArticle = handler;
        return () => { stopped = true; };
      }
    }
  });

  assert.equal(rootClasses.contains(SIDEBAR_CLASS), true);
  assert.equal(rootClasses.contains(VIEWS_CLASS), true);
  assert.equal(promotedClasses.contains(PROMOTED_CLASS), true);
  assert.equal(styleValues.get(ROW_HEIGHT_PROPERTY), '240px');
  assert.equal(mediaClasses.contains(PROMOTED_MEDIA_CLASS), true);
  assert.equal(pauseCount, 1);

  promotedArticle._placement = false;
  observedArticle(promotedArticle);
  assert.equal(promotedClasses.contains(PROMOTED_CLASS), true, 'same ad stays hidden during video subtree updates');

  mediaClasses.remove(PROMOTED_MEDIA_CLASS);
  eventListeners.get('play')({ target: media });
  assert.equal(mediaClasses.contains(PROMOTED_MEDIA_CLASS), true);
  assert.ok(pauseCount >= 2);

  const recycledNormalArticle = createArticle({ statusHref: '/builder/status/99' });
  recycledNormalArticle.closest = promotedArticle.closest;
  observedArticle(recycledNormalArticle);
  assert.equal(promotedClasses.contains(PROMOTED_CLASS), false, 'recycled cell is restored for a normal post');

  promotedArticle._placement = true;
  observedArticle(promotedArticle);

  feature.onConfigChange({
    hidePromotedAds: false,
    hideRightSidebar: false,
    hideViewCounts: false
  });
  assert.equal(rootClasses.contains(SIDEBAR_CLASS), false);
  assert.equal(rootClasses.contains(VIEWS_CLASS), false);
  assert.equal(promotedClasses.contains(PROMOTED_CLASS), false);
  assert.equal(styleValues.has(ROW_HEIGHT_PROPERTY), false);
  assert.equal(mediaClasses.contains(PROMOTED_MEDIA_CLASS), false);

  cleanup();
  assert.equal(stopped, true);
  assert.equal(styleElement.removed, true);
  assert.equal(eventListeners.has('play'), false);
});
