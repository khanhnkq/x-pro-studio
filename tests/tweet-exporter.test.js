const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const {
  EXPORT_WIDTH,
  EXPORT_HEIGHT,
  ASPECT_PRESETS,
  TEMPLATE_PRESETS,
  BACKGROUND_PRESETS,
  extractTweetData,
  findShowMoreControl,
  revealFullTweetText,
  wrapText,
  fitTextLayout,
  drawContainImage,
  renderTweetToCanvas,
  canvasToBlob,
  buildExportFilename
} = require('../content/tweet-exporter.js');

function textElement(text, attributes = {}) {
  return {
    innerText: text,
    textContent: text,
    getAttribute(name) { return attributes[name] || ''; }
  };
}

function metricElement(label) {
  return textElement('', { 'aria-label': label });
}

function createArticleFixture() {
  const mainStatusLink = { getAttribute: () => '/khanhnkq/status/123?ref_src=test' };
  const mainTime = {
    innerText: '2h',
    textContent: '2h',
    getAttribute: (name) => name === 'datetime' ? '2026-07-22T10:00:00.000Z' : '',
    closest: () => mainStatusLink
  };
  const quoteStatusLink = { getAttribute: () => '/github/status/456' };
  const quoteTime = {
    innerText: '4h',
    textContent: '4h',
    getAttribute: () => '',
    closest: () => quoteStatusLink
  };
  const quoteMap = new Map([
    ['[data-testid="tweetText"]', textElement('Quoted shipping context.')],
    ['[data-testid="User-Name"]', textElement('GitHub @github · 4h')],
    ['time', quoteTime],
    ['a[href*="/status/"]', quoteStatusLink]
  ]);
  const quote = { querySelector: (selector) => quoteMap.get(selector) || null };
  const photo = {
    tagName: 'IMG',
    currentSrc: 'https://pbs.twimg.com/media/photo.jpg',
    getAttribute: (name) => name === 'alt' ? 'Product screenshot' : '',
    closest: () => null
  };
  const video = {
    tagName: 'VIDEO',
    currentSrc: '',
    getAttribute: (name) => name === 'poster' ? 'https://pbs.twimg.com/ext_tw_video_thumb/video.jpg' : '',
    closest: () => null
  };
  const quotedPhoto = {
    tagName: 'IMG',
    currentSrc: 'https://pbs.twimg.com/media/quoted.jpg',
    getAttribute: () => '',
    closest: () => quote
  };
  const selectorMap = new Map([
    ['[data-testid="User-Name"]', textElement('Khanh @khanhnkq · 2h')],
    ['[data-testid="tweetText"]', textElement('Unicode stays intact 👨‍👩‍👧‍👦 — xin chào.', { lang: 'vi' })],
    ['time', mainTime],
    ['a[href*="/status/"]', mainStatusLink],
    ['[data-testid="Tweet-User-Avatar"] img, img[src*="profile_images"]', { currentSrc: 'https://pbs.twimg.com/profile_images/avatar.jpg' }],
    ['[data-testid="tweetPhoto"], video[poster]', {}],
    ['[data-testid="quoteTweet"]', quote],
    ['[data-testid="reply"]', metricElement('18 Bình luận')],
    ['[data-testid="retweet"]', metricElement('237 Bài đăng lại')],
    ['[data-testid="unretweet"]', null],
    ['[data-testid="like"]', metricElement('2.4K Lượt thích')],
    ['[data-testid="unlike"]', null],
    ['[data-testid="bookmark"]', metricElement('80 Dấu trang')],
    ['[data-testid="removeBookmark"]', null],
    ['a[href*="/analytics"]', metricElement('169.9K Lượt xem')]
  ]);

  return {
    querySelector(selector) { return selectorMap.get(selector) || null; },
    querySelectorAll(selector) {
      return selector === '[data-testid="tweetPhoto"] img, video[poster]'
        ? [photo, video, quotedPhoto]
        : [];
    }
  };
}

function createRecordingCanvas() {
  const calls = { drawImage: [], fillText: [] };
  const gradient = { addColorStop() {} };
  const context = {
    font: '400 16px sans-serif',
    textAlign: 'start',
    createLinearGradient: () => gradient,
    measureText(value) {
      const size = Number.parseFloat(this.font.match(/(\d+(?:\.\d+)?)px/)?.[1] || 16);
      return { width: Array.from(String(value)).length * size * 0.54 };
    },
    save() {},
    restore() {},
    scale() {},
    fillRect() {},
    beginPath() {},
    roundRect() {},
    moveTo() {},
    lineTo() {},
    quadraticCurveTo() {},
    closePath() {},
    fill() {},
    clip() {},
    drawImage(...args) { calls.drawImage.push(args); },
    fillText(...args) { calls.fillText.push(args); }
  };
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => context,
    toBlob(callback, type) { callback(new Blob(['png'], { type })); },
    toDataURL() { throw new Error('toDataURL must not be used'); }
  };
  return { canvas, context, calls };
}

test('extracts complete tweet export data including localized metrics, media and quote', () => {
  const tweet = extractTweetData(createArticleFixture(), 'https://x.com');

  assert.equal(tweet.name, 'Khanh');
  assert.equal(tweet.handle, '@khanhnkq');
  assert.equal(tweet.url, 'https://x.com/khanhnkq/status/123');
  assert.equal(tweet.language, 'vi');
  assert.equal(tweet.metrics.reposts, 237);
  assert.equal(tweet.metrics.views, 169_900);
  assert.equal(tweet.media.length, 2);
  assert.equal(tweet.media[1].type, 'video-poster');
  assert.equal(tweet.quote.name, 'GitHub');
  assert.equal(tweet.quote.url, 'https://x.com/github/status/456');
});

test('expands a localized long tweet before extraction and ignores quote controls', async () => {
  const tweetText = textElement('Đoạn nội dung đang bị rút gọn…');
  let expanded = false;
  const showMore = {
    innerText: 'Hiển thị thêm',
    textContent: 'Hiển thị thêm',
    closest: () => null,
    click() {
      expanded = true;
      tweetText.innerText = 'Đây là toàn bộ nội dung của bài viết dài sau khi được mở tự động.';
      tweetText.textContent = tweetText.innerText;
    }
  };
  const article = {
    querySelector(selector) {
      if (selector === '[data-testid="tweetText"]') return tweetText;
      if (selector === '[data-testid="tweet-text-show-more-link"]') return expanded ? null : showMore;
      return null;
    },
    querySelectorAll: () => []
  };

  assert.equal(findShowMoreControl(article), showMore);
  const result = await revealFullTweetText(article);
  assert.equal(result.expanded, true);
  assert.equal(result.text, 'Đây là toàn bộ nội dung của bài viết dài sau khi được mở tự động.');

  const quoteShowMore = {
    innerText: 'Show more',
    closest: () => ({}),
    click() { throw new Error('Quote control must not be clicked'); }
  };
  const quoteOnlyArticle = {
    querySelector(selector) {
      return selector === '[data-testid="tweetText"]' ? textElement('Main tweet') : null;
    },
    querySelectorAll: () => [quoteShowMore]
  };
  assert.equal(findShowMoreControl(quoteOnlyArticle), null);
});

test('wraps Unicode graphemes and long tokens without silently dropping content', () => {
  const { context } = createRecordingCanvas();
  context.font = '400 40px sans-serif';
  const source = 'Xin chào 👨‍👩‍👧‍👦\nsupercalifragilisticexpialidocious';
  const lines = wrapText(context, source, 180);
  const compact = lines.join('').replace(/\s+/g, '');

  assert.equal(compact, source.replace(/\s+/g, ''));
  assert.ok(lines.length > 2);
});

test('fits text by reducing font size and throws instead of truncating impossible content', () => {
  const { context } = createRecordingCanvas();
  const fitted = fitTextLayout(context, 'A moderately long sentence repeated '.repeat(8), {
    maxWidth: 900,
    maxHeight: 500,
    startFontSize: 80,
    minFontSize: 28
  });
  assert.ok(fitted.fontSize < 80);
  assert.throws(() => fitTextLayout(context, 'word '.repeat(1000), {
    maxWidth: 200,
    maxHeight: 20,
    startFontSize: 40,
    minFontSize: 36
  }), /too long/i);
});

test('contains post media at its original aspect ratio instead of cropping it', () => {
  const { context, calls } = createRecordingCanvas();
  drawContainImage(context, { width: 1600, height: 900 }, 0, 0, 1000, 1000, 32, '#000');

  assert.equal(calls.drawImage.length, 1);
  const [, x, y, width, height] = calls.drawImage[0];
  assert.equal(x, 0);
  assert.ok(Math.abs(y - 218.75) < 0.001);
  assert.equal(width, 1000);
  assert.ok(Math.abs(height - 562.5) < 0.001);
  assert.equal(width / height, 1600 / 900);
});

test('renders an actual 3840x2160 canvas and includes avatar, media, quote and metrics', async () => {
  const recording = createRecordingCanvas();
  const documentRef = { createElement: (tag) => tag === 'canvas' ? recording.canvas : {} };
  const tweet = extractTweetData(createArticleFixture(), 'https://x.com');
  const fakeImage = { width: 1200, height: 800 };
  const result = await renderTweetToCanvas(tweet, {
    documentRef,
    imageLoader: async () => fakeImage
  });

  assert.equal(result.canvas.width, EXPORT_WIDTH);
  assert.equal(result.canvas.height, EXPORT_HEIGHT);
  assert.deepEqual(result.warnings, []);
  assert.equal(recording.calls.drawImage.length, 3);
  assert.ok(recording.calls.fillText.some(([value]) => String(value).includes('X-Pro Studio')));
  assert.ok(recording.calls.fillText.some(([value]) => String(value).includes('Quoted shipping context')));
});

test('automatically extends the canvas for long posts without dropping the final text', async () => {
  const recording = createRecordingCanvas();
  const documentRef = { createElement: () => recording.canvas };
  const tweet = extractTweetData(createArticleFixture(), 'https://x.com');
  tweet.text = `BEGIN ${'nội dung dài '.repeat(700)}THE-END`;
  tweet.media = [];
  tweet.quote = null;

  const result = await renderTweetToCanvas(tweet, {
    documentRef,
    imageLoader: async () => ({ width: 600, height: 600 })
  });

  assert.equal(result.adaptive, true);
  assert.ok(result.canvas.height > EXPORT_HEIGHT);
  assert.equal(result.outputHeight, result.canvas.height);
  assert.match(result.layout.lines.join(' '), /THE-END$/);
  assert.ok(recording.calls.fillText.some(([value]) => String(value).includes('THE-END')));
});

test('encodes PNG through toBlob and builds a stable source-based filename', async () => {
  const recording = createRecordingCanvas();
  const blob = await canvasToBlob(recording.canvas);
  assert.equal(blob.type, 'image/png');
  assert.equal(
    buildExportFilename({ handle: '@khanhnkq', url: 'https://x.com/khanhnkq/status/123' }),
    'xpro-khanhnkq-123.png'
  );
});

test('supports wide, square and portrait output presets without stretching the logical layout', async () => {
  const tweet = extractTweetData(createArticleFixture(), 'https://x.com');
  for (const preset of Object.values(ASPECT_PRESETS)) {
    const recording = createRecordingCanvas();
    const documentRef = { createElement: () => recording.canvas };
    const result = await renderTweetToCanvas(tweet, {
      documentRef,
      aspectPreset: preset.id,
      backgroundPreset: 'paper',
      imageLoader: async () => ({ width: 1200, height: 800 })
    });
    assert.equal(result.canvas.width, preset.width);
    assert.equal(result.canvas.height, preset.height);
  }
  assert.deepEqual(Object.keys(BACKGROUND_PRESETS), ['midnight', 'graphite', 'paper']);
  assert.deepEqual(Object.keys(TEMPLATE_PRESETS), ['classic', 'minimal']);
});

test('minimal template omits media and metrics while preserving the tweet body', async () => {
  const recording = createRecordingCanvas();
  const documentRef = { createElement: () => recording.canvas };
  const tweet = extractTweetData(createArticleFixture(), 'https://x.com');
  await renderTweetToCanvas(tweet, {
    documentRef,
    templatePreset: 'minimal',
    imageLoader: async () => ({ width: 1200, height: 800 })
  });

  assert.equal(recording.calls.drawImage.length, 1);
  assert.ok(recording.calls.fillText.some(([value]) => String(value).includes('Unicode stays intact')));
  assert.ok(!recording.calls.fillText.some(([value]) => String(value).includes('Replies')));
});

test('Tweet Export UX exposes preview controls, states and a native action-row slot', () => {
  const source = fs.readFileSync(path.join(__dirname, '../content/tweet-exporter.js'), 'utf8');
  const styles = fs.readFileSync(path.join(__dirname, '../content/styles.css'), 'utf8');

  assert.match(source, /createTweetExportController/);
  assert.match(source, /xpro-export-preview-stage/);
  assert.match(source, /dataset\.aspectPreset/);
  assert.match(source, /dataset\.templatePreset/);
  assert.match(source, /downloadCurrentExport/);
  assert.match(source, /tweet-text-show-more-link/);
  assert.match(source, /drawMediaGallery/);
  assert.match(source, /event\.key === 'Escape'/);
  assert.match(styles, /\.xpro-export-btn-wrapper[\s\S]*flex: 1 1 0 !important/);
  assert.match(styles, /\.xpro-export-modal-body[\s\S]*grid-template-columns/);
  assert.match(styles, /\.xpro-export-status\[data-state="error"\]/);
});
