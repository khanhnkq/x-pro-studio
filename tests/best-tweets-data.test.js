const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const {
  parseMetricValue,
  parseTweetArticle,
  scoreTweet,
  rankTweets,
  resolveProfileActionsRow,
  calculateVerticalCenterOffset,
  themeFromBackgroundColor
} = require('../content/profile-sidebar.js');

function metricElement(label, text = '') {
  return {
    innerText: text,
    textContent: text,
    getAttribute(name) {
      return name === 'aria-label' ? label : '';
    }
  };
}

function createTweetArticle(options = {}) {
  const metrics = options.metrics || {};
  const statusHref = options.statusHref || '/builder/status/100';
  const timeLink = { getAttribute: () => statusHref };
  const time = {
    innerText: options.displayDate || '2h',
    textContent: options.displayDate || '2h',
    getAttribute: (name) => name === 'datetime' ? (options.timestamp || '2026-07-22T10:00:00.000Z') : '',
    closest: () => timeLink
  };
  const selectorMap = new Map([
    ['[data-testid="tweetText"]', options.text === '' ? null : { innerText: options.text || 'A useful post' }],
    ['time', time],
    ['[data-testid="User-Name"]', { innerText: options.authorText || `${options.authorName || 'Builder'}\n${options.authorHandle || '@builder'}` }],
    ['a[href*="/status/"]', timeLink],
    ['[data-testid="reply"]', metricElement(metrics.replies || '')],
    ['[data-testid="retweet"]', metricElement(metrics.reposts || '')],
    ['[data-testid="unretweet"]', null],
    ['[data-testid="like"]', metricElement(metrics.likes || '')],
    ['[data-testid="unlike"]', null],
    ['[data-testid="bookmark"]', metricElement(metrics.bookmarks || '')],
    ['[data-testid="removeBookmark"]', null],
    ['a[href*="/analytics"]', metricElement(metrics.views || '')],
    ['[data-testid="placementTracking"]', options.promoted ? {} : null]
  ]);

  return {
    classList: { contains: () => false },
    querySelector(selector) { return selectorMap.get(selector) || null; },
    closest() { return null; }
  };
}

test('parses compact and localized metric values', () => {
  const cases = new Map([
    ['1.2K Likes', 1_200],
    ['1,2K lượt thích', 1_200],
    ['12,345 Views', 12_345],
    ['840 Bookmarks', 840],
    ['7 Retweets', 7],
    ['237 Bài đăng lại', 237],
    ['150 Bình luận', 150],
    ['2M Views', 2_000_000],
    ['1.5万', 15_000],
    ['3億', 300_000_000],
    ['', 0]
  ]);
  for (const [input, expected] of cases) assert.equal(parseMetricValue(input), expected, input);
});

test('resolves the profile action row from X button[data-testid="userActions"]', () => {
  const row = {
    parentElement: null,
    querySelectorAll: () => [{}, {}, {}, {}],
    querySelector: () => null
  };
  const wrapper = {
    parentElement: row,
    querySelectorAll: () => [{}],
    querySelector: () => null
  };
  const actionButton = { parentElement: wrapper };

  assert.equal(resolveProfileActionsRow(actionButton), row);
});

test('calculates the correction needed to align with a native X action', () => {
  assert.equal(
    calculateVerticalCenterOffset(
      { top: 26, height: 68 },
      { top: 38, height: 72 }
    ),
    -14
  );
});

test('detects X light, dim and dark themes from the page background', () => {
  assert.equal(themeFromBackgroundColor('rgb(255, 255, 255)'), 'light');
  assert.equal(themeFromBackgroundColor('rgb(21, 32, 43)'), 'dim');
  assert.equal(themeFromBackgroundColor('rgb(0, 0, 0)'), 'dark');
});

test('Best Tweets action uses a native-height wrapper with measured correction', () => {
  const styles = fs.readFileSync(path.join(__dirname, '../content/styles.css'), 'utf8');
  const source = fs.readFileSync(path.join(__dirname, '../content/profile-sidebar.js'), 'utf8');

  assert.match(styles, /\.xpro-best-tweets-btn-wrapper[\s\S]*align-self: flex-start !important/);
  assert.match(styles, /height: var\(--xpro-profile-action-height, 34px\) !important/);
  assert.match(styles, /translateY\(var\(--xpro-profile-action-offset-y, 0px\)\) !important/);
  assert.match(styles, /\.xpro-native-pill-btn[\s\S]*height: 100% !important/);
  assert.match(source, /getBoundingClientRect\(\)\.height/);
});

test('Best Tweets modal uses native timeline rows and keyboard dismissal', () => {
  const styles = fs.readFileSync(path.join(__dirname, '../content/styles.css'), 'utf8');
  const source = fs.readFileSync(path.join(__dirname, '../content/profile-sidebar.js'), 'utf8');

  assert.match(styles, /\.xpro-tweet-item[\s\S]*border-radius: 0 !important/);
  assert.match(styles, /\.xpro-modal-overlay,\s*\.xpro-modal-overlay \*[\s\S]*TwitterChirp/);
  assert.match(styles, /\.xpro-tweet-placeholder\.is-loading/);
  assert.match(styles, /\.xpro-tweet-placeholder\.is-error/);
  assert.match(source, /event\.key === 'Escape'/);
  assert.doesNotMatch(source, /modal\.innerHTML/);
});

test('extracts canonical URL, timestamp, author and real metrics', () => {
  const tweet = parseTweetArticle(createTweetArticle({
    text: 'Shipping compounds when feedback loops stay short.',
    statusHref: '/khanhnkq/status/123456?ref_src=test',
    authorName: 'Khanh',
    authorHandle: '@khanhnkq',
    metrics: {
      replies: '18 Replies',
      reposts: '2.4K Reposts',
      likes: '15K Likes',
      bookmarks: '840 Bookmarks',
      views: '1.2M Views'
    }
  }), 'https://x.com');

  assert.equal(tweet.id, '123456');
  assert.equal(tweet.url, 'https://x.com/khanhnkq/status/123456');
  assert.equal(tweet.authorName, 'Khanh');
  assert.equal(tweet.authorHandle, '@khanhnkq');
  assert.deepEqual(tweet.metrics, {
    replies: 18,
    reposts: 2_400,
    likes: 15_000,
    bookmarks: 840,
    views: 1_200_000
  });
});

test('separates inline author, handle and timestamp without duplicating the date', () => {
  const tweet = parseTweetArticle(createTweetArticle({
    authorText: 'GitHub @github · 2h',
    displayDate: '2h'
  }), 'https://x.com');

  assert.equal(tweet.authorName, 'GitHub');
  assert.equal(tweet.authorHandle, '@github');
  assert.equal(tweet.displayDate, '2h');
});

test('scoring is deterministic and engagement outweighs raw views', () => {
  const engaged = { metrics: { likes: 500, reposts: 100, replies: 50, bookmarks: 20, views: 10_000 } };
  const viewed = { metrics: { likes: 10, reposts: 1, replies: 1, bookmarks: 0, views: 1_000_000 } };
  assert.equal(scoreTweet(engaged), scoreTweet(engaged));
  assert.ok(scoreTweet(engaged) > scoreTweet(viewed));
});

test('ranking removes promoted posts and duplicate URLs', () => {
  const low = createTweetArticle({
    statusHref: '/builder/status/1',
    metrics: { likes: '10 Likes' }
  });
  const high = createTweetArticle({
    statusHref: '/builder/status/2',
    metrics: { likes: '1K Likes', reposts: '100 Reposts' }
  });
  const duplicateHigh = createTweetArticle({
    statusHref: '/builder/status/2',
    metrics: { likes: '1K Likes', reposts: '100 Reposts' }
  });
  const promoted = createTweetArticle({
    promoted: true,
    statusHref: '/ads/status/3',
    metrics: { likes: '2M Likes' }
  });

  const ranked = rankTweets([low, promoted, high, duplicateHigh], 'https://x.com', 10);
  assert.deepEqual(ranked.map((tweet) => tweet.id), ['2', '1']);
});

test('skips entries without text or canonical status URL', () => {
  assert.equal(parseTweetArticle(createTweetArticle({ text: '' }), 'https://x.com'), null);
  const noUrl = createTweetArticle();
  noUrl.querySelector = (selector) => selector === '[data-testid="tweetText"]' ? { innerText: 'Text only' } : null;
  assert.equal(parseTweetArticle(noUrl, 'https://x.com'), null);
});
