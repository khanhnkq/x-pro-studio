(function (root, factory) {
  const api = factory();
  root.XProTweetExporter = Object.assign(root.XProTweetExporter || {}, api);

  if (root.document && root.XPro && typeof root.XPro.registerFeature === 'function') {
    root.XPro.registerFeature(api.createTweetExporterFeature(root.document));
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const EXPORT_WIDTH = 3840;
  const EXPORT_HEIGHT = 2160;
  const ACTION_ROW_SELECTOR = 'article[data-testid="tweet"] div[role="group"]';
  const SHOW_MORE_SELECTORS = Object.freeze([
    '[data-testid="tweet-text-show-more-link"]',
    '[data-testid="tweetTextShowMore"]'
  ]);
  const SHOW_MORE_LABELS = new Set([
    'show more',
    'hiển thị thêm',
    'mostrar más',
    'voir plus',
    'mehr anzeigen',
    'mostra altro',
    'mostrar mais',
    'さらに表示',
    '자세히 보기',
    '显示更多',
    '顯示更多'
  ]);
  const ASPECT_PRESETS = Object.freeze({
    wide: Object.freeze({ id: 'wide', label: '16:9', width: 3840, height: 2160, previewWidth: 960, previewHeight: 540 }),
    square: Object.freeze({ id: 'square', label: '1:1', width: 2160, height: 2160, previewWidth: 720, previewHeight: 720 }),
    portrait: Object.freeze({ id: 'portrait', label: '4:5', width: 2160, height: 2700, previewWidth: 576, previewHeight: 720 })
  });
  const TEMPLATE_PRESETS = Object.freeze({
    classic: Object.freeze({ id: 'classic', label: 'Classic', description: 'Đầy đủ media và metrics' }),
    minimal: Object.freeze({ id: 'minimal', label: 'Minimal', description: 'Tập trung vào nội dung chữ' })
  });
  const BACKGROUND_PRESETS = Object.freeze({
    midnight: Object.freeze({
      id: 'midnight', label: 'Midnight', gradient: ['#0b1220', '#13233d', '#08111f'],
      card: '#000000', quote: '#16181c', text: '#f7f9f9', muted: '#71767b', accent: '#1d9bf0', shadow: 'rgba(0, 0, 0, 0.38)'
    }),
    graphite: Object.freeze({
      id: 'graphite', label: 'Graphite', gradient: ['#0f1419', '#20262d', '#0f1419'],
      card: '#16181c', quote: '#202327', text: '#f7f9f9', muted: '#8b98a5', accent: '#1d9bf0', shadow: 'rgba(0, 0, 0, 0.34)'
    }),
    paper: Object.freeze({
      id: 'paper', label: 'Paper', gradient: ['#e7edf1', '#f7f9f9', '#dbe4ea'],
      card: '#ffffff', quote: '#eff3f4', text: '#0f1419', muted: '#536471', accent: '#1681c4', shadow: 'rgba(83, 100, 113, 0.22)'
    })
  });
  const METRIC_SELECTORS = Object.freeze({
    replies: ['[data-testid="reply"]'],
    reposts: ['[data-testid="retweet"]', '[data-testid="unretweet"]'],
    likes: ['[data-testid="like"]', '[data-testid="unlike"]'],
    bookmarks: ['[data-testid="bookmark"]', '[data-testid="removeBookmark"]'],
    views: ['a[href*="/analytics"]']
  });

  function parseMetricValue(value) {
    const source = String(value || '').replace(/[\u00a0\u202f]/g, ' ').trim();
    const compactMatch = source.match(/(\d[\d\s.,]*?)\s*([kmbt]|万|億|亿)(?!\p{L})/iu);
    const match = compactMatch || source.match(/(\d[\d\s.,]*)/);
    if (!match) return 0;

    const suffix = (match[2] || '').toLowerCase();
    let numberPart = match[1].replace(/\s+/g, '');
    if (suffix) {
      const decimalIndex = Math.max(numberPart.lastIndexOf(','), numberPart.lastIndexOf('.'));
      if (decimalIndex >= 0) {
        numberPart = `${numberPart.slice(0, decimalIndex).replace(/[.,]/g, '')}.${numberPart.slice(decimalIndex + 1).replace(/[.,]/g, '')}`;
      }
    } else {
      numberPart = numberPart.replace(/[.,]/g, '');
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
    return Math.max(0, Math.round((Number.parseFloat(numberPart) || 0) * (multipliers[suffix] || 1)));
  }

  function readMetricElement(element) {
    if (!element) return 0;
    const candidates = [
      element.getAttribute?.('aria-label'),
      element.getAttribute?.('title'),
      element.innerText,
      element.textContent
    ];
    for (const candidate of candidates) {
      const value = parseMetricValue(candidate);
      if (value > 0) return value;
    }
    return 0;
  }

  function readMetrics(article) {
    const metrics = {};
    for (const [name, selectors] of Object.entries(METRIC_SELECTORS)) {
      metrics[name] = 0;
      for (const selector of selectors) {
        const element = article.querySelector(selector);
        if (!element) continue;
        metrics[name] = readMetricElement(element);
        break;
      }
    }
    return metrics;
  }

  function absoluteUrl(value, baseUrl) {
    if (!value) return '';
    try {
      return new URL(value, baseUrl || 'https://x.com').href;
    } catch (_) {
      return '';
    }
  }

  function extractAuthor(authorElement) {
    const source = String(authorElement?.innerText || authorElement?.textContent || '').trim();
    const handleMatch = source.match(/@[a-z0-9_]{1,15}/i);
    const handle = handleMatch?.[0] || '';
    const name = handleMatch
      ? source.slice(0, handleMatch.index).split('\n')[0].trim()
      : source.split('\n').map((line) => line.trim()).find(Boolean) || '';
    return { name: name || 'X User', handle: handle || '@user' };
  }

  function extractStatusUrl(article, baseUrl) {
    const time = article.querySelector('time');
    const link = time?.closest?.('a[href*="/status/"]') || article.querySelector('a[href*="/status/"]');
    const url = absoluteUrl(link?.getAttribute?.('href'), baseUrl);
    if (!url) return '';
    const normalized = new URL(url);
    normalized.search = '';
    normalized.hash = '';
    return normalized.href;
  }

  function extractQuoteTweet(article, baseUrl) {
    const quote = article.querySelector('[data-testid="quoteTweet"]');
    if (!quote) return null;
    const text = String(quote.querySelector('[data-testid="tweetText"]')?.innerText || '').trim();
    const author = extractAuthor(quote.querySelector('[data-testid="User-Name"]'));
    const time = quote.querySelector('time');
    return {
      ...author,
      text,
      date: String(time?.innerText || time?.textContent || '').trim(),
      url: extractStatusUrl(quote, baseUrl)
    };
  }

  function extractMedia(article, baseUrl) {
    const media = [];
    const seen = new Set();
    const candidates = article.querySelectorAll('[data-testid="tweetPhoto"] img, video[poster]');
    for (const element of candidates) {
      if (element.closest?.('[data-testid="quoteTweet"]')) continue;
      const source = element.tagName?.toLowerCase() === 'video'
        ? element.getAttribute?.('poster')
        : element.currentSrc || element.getAttribute?.('src');
      const url = absoluteUrl(source, baseUrl);
      if (!url || seen.has(url)) continue;
      seen.add(url);
      media.push({
        type: element.tagName?.toLowerCase() === 'video' ? 'video-poster' : 'image',
        url,
        alt: String(element.getAttribute?.('alt') || '').trim()
      });
    }
    return media;
  }

  function extractTweetData(article, baseUrl) {
    if (!article) throw new TypeError('A tweet article is required.');
    const author = extractAuthor(article.querySelector('[data-testid="User-Name"]'));
    const textElement = article.querySelector('[data-testid="tweetText"]');
    const time = article.querySelector('time');
    const avatar = article.querySelector('[data-testid="Tweet-User-Avatar"] img, img[src*="profile_images"]');
    const text = String(textElement?.innerText || textElement?.textContent || '').trim();
    const statusUrl = extractStatusUrl(article, baseUrl);
    if (!text && !article.querySelector('[data-testid="tweetPhoto"], video[poster]')) {
      throw new Error('Tweet has no exportable text or media.');
    }

    return {
      ...author,
      avatarUrl: absoluteUrl(avatar?.currentSrc || avatar?.getAttribute?.('src'), baseUrl),
      text,
      language: textElement?.getAttribute?.('lang') || '',
      date: String(time?.innerText || time?.textContent || '').trim(),
      timestamp: time?.getAttribute?.('datetime') || '',
      url: statusUrl,
      metrics: readMetrics(article),
      media: extractMedia(article, baseUrl),
      quote: extractQuoteTweet(article, baseUrl)
    };
  }

  function readMainTweetText(article) {
    const element = article?.querySelector?.('[data-testid="tweetText"]');
    return String(element?.innerText || element?.textContent || '').trim();
  }

  function isQuoteControl(element) {
    return Boolean(element?.closest?.('[data-testid="quoteTweet"]'));
  }

  function normalizeControlText(value) {
    return String(value || '').trim().replace(/\s+/gu, ' ').toLocaleLowerCase();
  }

  function findShowMoreControl(article) {
    if (!article?.querySelector) return null;
    for (const selector of SHOW_MORE_SELECTORS) {
      const control = article.querySelector(selector);
      if (control && !isQuoteControl(control)) return control;
    }

    const controls = article.querySelectorAll?.('button, [role="button"]') || [];
    for (const control of controls) {
      if (isQuoteControl(control)) continue;
      const label = normalizeControlText(
        control.innerText || control.textContent || control.getAttribute?.('aria-label')
      );
      if (SHOW_MORE_LABELS.has(label)) return control;
    }
    return null;
  }

  async function revealFullTweetText(article, options) {
    if (!article) return { expanded: false, text: '' };
    const settings = options || {};
    const initialText = readMainTweetText(article);
    const control = findShowMoreControl(article);
    if (!control || typeof control.click !== 'function') {
      return { expanded: false, text: initialText };
    }

    const MutationObserverClass = settings.MutationObserverClass
      || article.ownerDocument?.defaultView?.MutationObserver
      || globalThis.MutationObserver;
    const setTimer = settings.setTimeoutFn || globalThis.setTimeout;
    const clearTimer = settings.clearTimeoutFn || globalThis.clearTimeout;

    return new Promise((resolve) => {
      let observer = null;
      let timer = null;
      let settled = false;
      const finish = (expanded) => {
        if (settled) return;
        settled = true;
        observer?.disconnect?.();
        if (timer !== null && typeof clearTimer === 'function') clearTimer(timer);
        resolve({ expanded, text: readMainTweetText(article) });
      };
      const check = () => {
        const currentText = readMainTweetText(article);
        if (currentText !== initialText || !findShowMoreControl(article)) finish(true);
      };

      if (typeof MutationObserverClass === 'function') {
        observer = new MutationObserverClass(check);
        observer.observe(article, { subtree: true, childList: true, characterData: true });
      }
      try {
        control.click();
      } catch (_) {
        finish(false);
        return;
      }
      check();
      if (settled) return;
      if (typeof setTimer === 'function') timer = setTimer(() => finish(readMainTweetText(article) !== initialText), 1500);
      else finish(false);
    });
  }

  function segmentGraphemes(value) {
    if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
      const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
      return [...segmenter.segment(value)].map((entry) => entry.segment);
    }
    return Array.from(value);
  }

  function breakLongToken(context, token, maxWidth) {
    const chunks = [];
    let chunk = '';
    for (const grapheme of segmentGraphemes(token)) {
      const candidate = chunk + grapheme;
      if (chunk && context.measureText(candidate).width > maxWidth) {
        chunks.push(chunk);
        chunk = grapheme;
      } else {
        chunk = candidate;
      }
    }
    if (chunk) chunks.push(chunk);
    return chunks;
  }

  function wrapText(context, text, maxWidth) {
    const lines = [];
    const paragraphs = String(text || '').replace(/\r\n?/g, '\n').split('\n');
    for (const paragraph of paragraphs) {
      if (!paragraph) {
        lines.push('');
        continue;
      }
      const words = paragraph.trim().split(/\s+/u);
      let line = '';
      for (const word of words) {
        const candidate = line ? `${line} ${word}` : word;
        if (context.measureText(candidate).width <= maxWidth) {
          line = candidate;
          continue;
        }
        if (line) {
          lines.push(line);
          line = '';
        }
        if (context.measureText(word).width <= maxWidth) {
          line = word;
          continue;
        }
        const chunks = breakLongToken(context, word, maxWidth);
        lines.push(...chunks.slice(0, -1));
        line = chunks[chunks.length - 1] || '';
      }
      lines.push(line);
    }
    return lines;
  }

  function fitTextLayout(context, text, options) {
    const settings = {
      maxWidth: options.maxWidth,
      maxHeight: options.maxHeight,
      startFontSize: options.startFontSize || 104,
      minFontSize: options.minFontSize || 52,
      lineHeightRatio: options.lineHeightRatio || 1.25,
      fontWeight: options.fontWeight || 500,
      fontFamily: options.fontFamily || 'TwitterChirp, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
    };
    let smallestLayout = null;
    for (let size = settings.startFontSize; size >= settings.minFontSize; size -= 4) {
      context.font = `${settings.fontWeight} ${size}px ${settings.fontFamily}`;
      const lines = wrapText(context, text, settings.maxWidth);
      const lineHeight = Math.round(size * settings.lineHeightRatio);
      smallestLayout = {
        font: context.font,
        fontSize: size,
        lineHeight,
        lines,
        height: lines.length * lineHeight,
        overflow: lines.length * lineHeight > settings.maxHeight
      };
      if (lines.length * lineHeight <= settings.maxHeight) {
        return smallestLayout;
      }
    }
    if (options.allowOverflow && smallestLayout) return smallestLayout;
    throw new RangeError('Tweet text is too long for the selected 4K layout.');
  }

  function roundedRect(context, x, y, width, height, radius) {
    context.beginPath();
    if (typeof context.roundRect === 'function') {
      context.roundRect(x, y, width, height, radius);
      return;
    }
    const r = Math.min(radius, width / 2, height / 2);
    context.moveTo(x + r, y);
    context.lineTo(x + width - r, y);
    context.quadraticCurveTo(x + width, y, x + width, y + r);
    context.lineTo(x + width, y + height - r);
    context.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
    context.lineTo(x + r, y + height);
    context.quadraticCurveTo(x, y + height, x, y + height - r);
    context.lineTo(x, y + r);
    context.quadraticCurveTo(x, y, x + r, y);
    context.closePath();
  }

  function drawCoverImage(context, image, x, y, width, height, radius) {
    const sourceWidth = image.naturalWidth || image.videoWidth || image.width;
    const sourceHeight = image.naturalHeight || image.videoHeight || image.height;
    if (!sourceWidth || !sourceHeight) return;
    const scale = Math.max(width / sourceWidth, height / sourceHeight);
    const cropWidth = width / scale;
    const cropHeight = height / scale;
    const sourceX = (sourceWidth - cropWidth) / 2;
    const sourceY = (sourceHeight - cropHeight) / 2;
    context.save();
    roundedRect(context, x, y, width, height, radius);
    context.clip();
    context.drawImage(image, sourceX, sourceY, cropWidth, cropHeight, x, y, width, height);
    context.restore();
  }

  function drawContainImage(context, image, x, y, width, height, radius, backgroundColor) {
    const sourceWidth = image.naturalWidth || image.videoWidth || image.width;
    const sourceHeight = image.naturalHeight || image.videoHeight || image.height;
    if (!sourceWidth || !sourceHeight) return;
    const scale = Math.min(width / sourceWidth, height / sourceHeight);
    const destinationWidth = sourceWidth * scale;
    const destinationHeight = sourceHeight * scale;
    const destinationX = x + (width - destinationWidth) / 2;
    const destinationY = y + (height - destinationHeight) / 2;

    context.save();
    roundedRect(context, x, y, width, height, radius);
    context.fillStyle = backgroundColor || '#16181c';
    context.fill();
    context.clip();
    context.drawImage(image, destinationX, destinationY, destinationWidth, destinationHeight);
    context.restore();
  }

  function drawMediaGallery(context, images, frame, palette) {
    const items = Array.from(images || []).filter(Boolean).slice(0, 4);
    if (!items.length) return;
    const { x, y, width, height } = frame;
    const gap = Math.max(16, Math.round(Math.min(width, height) * 0.018));
    const radius = 42;
    const background = palette?.quote || '#16181c';
    const tile = (image, tileX, tileY, tileWidth, tileHeight) => {
      drawContainImage(context, image, tileX, tileY, tileWidth, tileHeight, radius, background);
    };

    if (items.length === 1) {
      tile(items[0], x, y, width, height);
    } else if (items.length === 2) {
      const tileWidth = (width - gap) / 2;
      tile(items[0], x, y, tileWidth, height);
      tile(items[1], x + tileWidth + gap, y, tileWidth, height);
    } else if (items.length === 3) {
      const tileWidth = (width - gap) / 2;
      const tileHeight = (height - gap) / 2;
      tile(items[0], x, y, tileWidth, height);
      tile(items[1], x + tileWidth + gap, y, tileWidth, tileHeight);
      tile(items[2], x + tileWidth + gap, y + tileHeight + gap, tileWidth, tileHeight);
    } else {
      const tileWidth = (width - gap) / 2;
      const tileHeight = (height - gap) / 2;
      items.forEach((image, index) => {
        const column = index % 2;
        const row = Math.floor(index / 2);
        tile(image, x + column * (tileWidth + gap), y + row * (tileHeight + gap), tileWidth, tileHeight);
      });
    }
  }

  async function defaultImageLoader(source, options) {
    const fetchImpl = options.fetchImpl || globalThis.fetch;
    if (typeof fetchImpl !== 'function') throw new Error('Image fetch is unavailable.');
    const response = await fetchImpl(source);
    if (!response.ok) throw new Error(`Image request failed with ${response.status}.`);
    const blob = await response.blob();
    if (typeof globalThis.createImageBitmap === 'function') return globalThis.createImageBitmap(blob);

    const documentRef = options.documentRef;
    const view = documentRef.defaultView || globalThis;
    const objectUrl = view.URL.createObjectURL(blob);
    try {
      const image = documentRef.createElement('img');
      image.src = objectUrl;
      if (typeof image.decode === 'function') await image.decode();
      else await new Promise((resolve, reject) => {
        image.onload = resolve;
        image.onerror = reject;
      });
      return image;
    } finally {
      view.URL.revokeObjectURL(objectUrl);
    }
  }

  function drawTextLines(context, layout, x, y) {
    context.font = layout.font;
    layout.lines.forEach((line, index) => {
      context.fillText(line, x, y + index * layout.lineHeight);
    });
  }

  function formatMetric(value) {
    return new Intl.NumberFormat(undefined, { notation: 'compact', maximumFractionDigits: 1 }).format(value || 0);
  }

  async function renderTweetToCanvas(tweet, options) {
    const settings = options || {};
    const documentRef = settings.documentRef || globalThis.document;
    if (!documentRef) throw new Error('A document is required to render the export canvas.');
    const aspect = ASPECT_PRESETS[settings.aspectPreset] || ASPECT_PRESETS.wide;
    const template = TEMPLATE_PRESETS[settings.templatePreset] || TEMPLATE_PRESETS.classic;
    const palette = BACKGROUND_PRESETS[settings.backgroundPreset] || BACKGROUND_PRESETS.midnight;
    const canvas = documentRef.createElement('canvas');
    canvas.width = settings.width || aspect.width;
    const baseCanvasHeight = settings.height || aspect.height;
    canvas.height = baseCanvasHeight;
    let context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D rendering is unavailable.');

    const renderScale = canvas.width / EXPORT_WIDTH;
    const baseLogicalHeight = baseCanvasHeight / renderScale;
    const canvasLayout = {
      wide: {
        cardY: 220, cardHeight: 1720, avatarY: 360, authorY: 420, handleY: 495,
        bodyY: 680, bodyWidthWithMedia: 1640, bodyHeightWithMedia: 920,
        bodyHeightWithoutMedia: 920, mediaX: 2260, mediaY: 620, mediaWidth: 1080, mediaHeight: 930,
        metricsY: 1780, footerY: 1870
      },
      square: {
        cardY: 360, cardHeight: 3120, avatarY: 540, authorY: 600, handleY: 675,
        bodyY: 880, bodyWidthWithMedia: 3000, bodyHeightWithMedia: 950,
        bodyHeightWithoutMedia: 1900, mediaX: 420, mediaY: 2050, mediaWidth: 3000, mediaHeight: 950,
        metricsY: 3200, footerY: 3320
      },
      portrait: {
        cardY: 480, cardHeight: 3840, avatarY: 700, authorY: 760, handleY: 835,
        bodyY: 1050, bodyWidthWithMedia: 3000, bodyHeightWithMedia: 1250,
        bodyHeightWithoutMedia: 2600, mediaX: 420, mediaY: 2700, mediaWidth: 3000, mediaHeight: 1050,
        metricsY: 3960, footerY: 4100
      }
    }[aspect.id] || null;

    const warnings = [];
    const imageLoader = settings.imageLoader || ((source) => defaultImageLoader(source, { documentRef, fetchImpl: settings.fetchImpl }));
    let avatarImage = null;
    let mediaImages = [];
    if (tweet.avatarUrl) {
      try {
        avatarImage = await imageLoader(tweet.avatarUrl);
      } catch (_) {
        warnings.push('avatar-unavailable');
      }
    }
    if (template.id === 'classic' && tweet.media?.length) {
      const mediaResults = await Promise.allSettled(
        tweet.media.slice(0, 4).map((item) => imageLoader(item.url))
      );
      mediaImages = mediaResults.flatMap((result) => {
        if (result.status === 'fulfilled') return [result.value];
        warnings.push('media-unavailable');
        return [];
      });
    }

    const hasMedia = template.id === 'classic' && mediaImages.length > 0;
    const hasQuote = template.id === 'classic' && Boolean(tweet.quote?.text);
    const bodyX = 420;
    const bodyY = canvasLayout.bodyY;
    const bodyWidth = hasMedia ? canvasLayout.bodyWidthWithMedia : 3000;
    const quoteReserve = hasQuote ? 370 : 0;
    const bodyMaxHeight = Math.max(
      120,
      (hasMedia ? canvasLayout.bodyHeightWithMedia : canvasLayout.bodyHeightWithoutMedia) - quoteReserve
    );
    const layout = fitTextLayout(context, tweet.text || '', {
      maxWidth: bodyWidth,
      maxHeight: bodyMaxHeight,
      startFontSize: hasMedia ? 88 : 104,
      minFontSize: 52,
      lineHeightRatio: 1.23,
      allowOverflow: true
    });
    const quoteLayout = hasQuote ? fitTextLayout(context, tweet.quote.text, {
      maxWidth: bodyWidth - 92,
      maxHeight: 155,
      startFontSize: 42,
      minFontSize: 30,
      lineHeightRatio: 1.2,
      fontWeight: 400,
      allowOverflow: true
    }) : null;
    const quoteY = hasQuote ? bodyY + layout.height + 50 : 0;
    const quoteHeight = hasQuote ? Math.max(300, 195 + quoteLayout.height) : 0;
    const textContentBottom = hasQuote ? quoteY + quoteHeight : bodyY + layout.height;
    const mediaY = hasMedia && aspect.id !== 'wide'
      ? Math.max(canvasLayout.mediaY, textContentBottom + 90)
      : canvasLayout.mediaY;
    const mediaBottom = hasMedia ? mediaY + canvasLayout.mediaHeight : 0;
    const contentBottom = Math.max(textContentBottom, mediaBottom);
    const metricsY = Math.max(canvasLayout.metricsY, contentBottom + 130);
    const footerY = Math.max(canvasLayout.footerY, metricsY + 90);
    const cardHeight = Math.max(canvasLayout.cardHeight, footerY + 70 - canvasLayout.cardY);
    const logicalHeight = Math.max(baseLogicalHeight, canvasLayout.cardY + cardHeight + 220);
    const adaptive = logicalHeight > baseLogicalHeight + 1;

    canvas.height = Math.ceil(logicalHeight * renderScale);
    context = canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D rendering is unavailable.');
    context.save();
    context.scale(renderScale, renderScale);

    const gradient = context.createLinearGradient(0, 0, EXPORT_WIDTH, logicalHeight);
    gradient.addColorStop(0, palette.gradient[0]);
    gradient.addColorStop(0.52, palette.gradient[1]);
    gradient.addColorStop(1, palette.gradient[2]);
    context.fillStyle = gradient;
    context.fillRect(0, 0, EXPORT_WIDTH, logicalHeight);

    context.save();
    context.shadowColor = palette.shadow;
    context.shadowBlur = 90;
    context.shadowOffsetY = 34;
    context.fillStyle = palette.card;
    roundedRect(context, 280, canvasLayout.cardY, 3280, cardHeight, 72);
    context.fill();
    context.restore();

    if (avatarImage) {
      drawCoverImage(context, avatarImage, 420, canvasLayout.avatarY, 164, 164, 82);
    } else {
      context.fillStyle = palette.accent;
      roundedRect(context, 420, canvasLayout.avatarY, 164, 164, 82);
      context.fill();
      context.fillStyle = '#ffffff';
      context.font = '700 72px TwitterChirp, -apple-system, sans-serif';
      context.textAlign = 'center';
      context.fillText(segmentGraphemes(tweet.name || 'X')[0] || 'X', 502, canvasLayout.avatarY + 106);
      context.textAlign = 'start';
    }

    context.fillStyle = palette.text;
    context.font = '700 68px TwitterChirp, -apple-system, sans-serif';
    context.fillText(tweet.name || 'X User', 630, canvasLayout.authorY);
    context.fillStyle = palette.muted;
    context.font = '400 48px TwitterChirp, -apple-system, sans-serif';
    context.fillText([tweet.handle, tweet.date].filter(Boolean).join(' · '), 630, canvasLayout.handleY);

    context.fillStyle = palette.text;
    drawTextLines(context, layout, bodyX, bodyY);

    if (hasQuote) {
      context.fillStyle = palette.quote;
      roundedRect(context, bodyX, quoteY, bodyWidth, quoteHeight, 36);
      context.fill();
      context.fillStyle = palette.text;
      context.font = '700 42px TwitterChirp, -apple-system, sans-serif';
      context.fillText([tweet.quote.name, tweet.quote.handle].filter(Boolean).join(' '), bodyX + 46, quoteY + 70);
      context.fillStyle = palette.text;
      drawTextLines(context, quoteLayout, bodyX + 46, quoteY + 145);
    }

    if (hasMedia) {
      drawMediaGallery(context, mediaImages, {
        x: canvasLayout.mediaX,
        y: mediaY,
        width: canvasLayout.mediaWidth,
        height: canvasLayout.mediaHeight
      }, palette);
    }

    const metricItems = template.id === 'classic' ? [
      ['Replies', tweet.metrics?.replies],
      ['Reposts', tweet.metrics?.reposts],
      ['Likes', tweet.metrics?.likes],
      ['Bookmarks', tweet.metrics?.bookmarks],
      ['Views', tweet.metrics?.views]
    ].filter((entry) => entry[1] > 0) : [];
    context.font = '500 40px TwitterChirp, -apple-system, sans-serif';
    let metricX = 420;
    for (const [label, value] of metricItems) {
      const metricText = `${formatMetric(value)} ${label}`;
      context.fillStyle = palette.muted;
      context.fillText(metricText, metricX, metricsY);
      metricX += context.measureText(metricText).width + 70;
    }

    context.fillStyle = palette.accent;
    context.font = '700 36px TwitterChirp, -apple-system, sans-serif';
    context.fillText('X-Pro Studio', 420, footerY);
    if (tweet.url) {
      context.fillStyle = palette.muted;
      context.font = '400 30px TwitterChirp, -apple-system, sans-serif';
      context.textAlign = 'right';
      context.fillText(tweet.url.replace(/^https?:\/\//, ''), 3360, footerY);
      context.textAlign = 'start';
    }
    context.restore();
    const outputScale = aspect.width / EXPORT_WIDTH;
    return {
      canvas,
      warnings,
      layout,
      adaptive,
      outputWidth: aspect.width,
      outputHeight: Math.ceil(logicalHeight * outputScale)
    };
  }

  function canvasToBlob(canvas) {
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error('PNG encoding failed.'));
      }, 'image/png');
    });
  }

  function buildExportFilename(tweet, now) {
    const handle = String(tweet.handle || 'tweet').replace(/^@/, '').replace(/[^a-z0-9_-]+/gi, '-');
    const id = String(tweet.url || '').match(/\/status\/(\d+)/)?.[1] || String(now || Date.now());
    return `xpro-${handle || 'tweet'}-${id}.png`;
  }

  function downloadBlob(documentRef, blob, filename) {
    const view = documentRef.defaultView || globalThis;
    const objectUrl = view.URL.createObjectURL(blob);
    const anchor = documentRef.createElement('a');
    anchor.href = objectUrl;
    anchor.download = filename;
    anchor.style.display = 'none';
    documentRef.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    view.setTimeout(() => view.URL.revokeObjectURL(objectUrl), 0);
  }

  function createPathIcon(documentRef, pathData, size) {
    const icon = documentRef.createElementNS('http://www.w3.org/2000/svg', 'svg');
    icon.setAttribute('viewBox', '0 0 24 24');
    icon.setAttribute('width', String(size || 20));
    icon.setAttribute('height', String(size || 20));
    icon.setAttribute('aria-hidden', 'true');
    const path = documentRef.createElementNS('http://www.w3.org/2000/svg', 'path');
    path.setAttribute('d', pathData);
    path.setAttribute('fill', 'currentColor');
    icon.appendChild(path);
    return icon;
  }

  function createTweetExportController(documentRef, controllerOptions) {
    const settings = controllerOptions || {};
    let modal = null;
    let triggerButton = null;
    let currentTweet = null;
    let aspectPreset = 'wide';
    let templatePreset = 'classic';
    let backgroundPreset = 'midnight';
    let renderToken = 0;
    let sessionImageLoader = null;

    function element(tagName, className, text) {
      const node = documentRef.createElement(tagName);
      if (className) node.className = className;
      if (text !== undefined) node.textContent = text;
      return node;
    }

    function detectTheme() {
      const view = documentRef.defaultView;
      const color = view?.getComputedStyle?.(documentRef.body)?.backgroundColor || 'rgb(0, 0, 0)';
      const channels = color.match(/[\d.]+/g)?.slice(0, 3).map(Number) || [0, 0, 0];
      const luminance = channels[0] * 0.299 + channels[1] * 0.587 + channels[2] * 0.114;
      if (luminance > 170) return 'light';
      if (channels[2] - channels[0] >= 10) return 'dim';
      return 'dark';
    }

    function getCachedImageLoader(customLoader) {
      const cache = new Map();
      const loader = customLoader || ((source) => defaultImageLoader(source, { documentRef }));
      return (source) => {
        if (!cache.has(source)) cache.set(source, Promise.resolve().then(() => loader(source)));
        return cache.get(source);
      };
    }

    function setStatus(message, state) {
      if (!modal) return;
      const status = modal.querySelector('.xpro-export-status');
      status.textContent = message;
      status.dataset.state = state || 'idle';
    }

    function syncOptionState() {
      if (!modal) return;
      modal.querySelectorAll('[data-aspect-preset]').forEach((button) => {
        const selected = button.dataset.aspectPreset === aspectPreset;
        button.setAttribute('aria-pressed', String(selected));
      });
      modal.querySelectorAll('[data-background-preset]').forEach((button) => {
        const selected = button.dataset.backgroundPreset === backgroundPreset;
        button.setAttribute('aria-pressed', String(selected));
      });
      modal.querySelectorAll('[data-template-preset]').forEach((button) => {
        const selected = button.dataset.templatePreset === templatePreset;
        button.setAttribute('aria-pressed', String(selected));
      });
      const preset = ASPECT_PRESETS[aspectPreset];
      modal.querySelector('.xpro-export-size').textContent = `${preset.width}×${preset.height} PNG`;
    }

    async function renderPreview() {
      if (!modal || !currentTweet) return;
      const token = ++renderToken;
      const stage = modal.querySelector('.xpro-export-preview-stage');
      const downloadButton = modal.querySelector('.xpro-export-download');
      stage.dataset.state = 'loading';
      stage.dataset.adaptive = 'false';
      stage.replaceChildren(element('div', 'xpro-export-preview-skeleton', 'Đang dựng bản xem trước…'));
      downloadButton.disabled = true;
      setStatus('Đang dựng bản xem trước…', 'loading');
      const preset = ASPECT_PRESETS[aspectPreset];
      try {
        const result = await renderTweetToCanvas(currentTweet, {
          documentRef,
          width: preset.previewWidth,
          height: preset.previewHeight,
          aspectPreset,
          templatePreset,
          backgroundPreset,
          imageLoader: sessionImageLoader
        });
        if (token !== renderToken || modal.hidden) return;
        result.canvas.className = 'xpro-export-preview-canvas';
        stage.replaceChildren(result.canvas);
        stage.dataset.state = 'ready';
        stage.dataset.adaptive = String(result.adaptive);
        downloadButton.disabled = false;
        const warning = result.warnings.length ? ' · một số media không tải được' : '';
        const adaptiveNote = result.adaptive ? ' · tự mở rộng theo nội dung' : '';
        modal.querySelector('.xpro-export-size').textContent = `${result.outputWidth}×${result.outputHeight} PNG`;
        setStatus(
          `Sẵn sàng · ${result.outputWidth}×${result.outputHeight}${adaptiveNote}${warning}`,
          result.warnings.length ? 'warning' : 'ready'
        );
      } catch (error) {
        if (token !== renderToken || modal.hidden) return;
        stage.dataset.state = 'error';
        stage.dataset.adaptive = 'false';
        stage.replaceChildren(element('div', 'xpro-export-preview-error', error.message));
        setStatus(error.message, 'error');
      }
    }

    async function downloadCurrentExport() {
      if (!modal || !currentTweet) return;
      const downloadButton = modal.querySelector('.xpro-export-download');
      downloadButton.disabled = true;
      downloadButton.setAttribute('aria-busy', 'true');
      setStatus('Đang render PNG chất lượng đầy đủ…', 'loading');
      try {
        const result = await renderTweetToCanvas(currentTweet, {
          documentRef,
          aspectPreset,
          templatePreset,
          backgroundPreset,
          imageLoader: sessionImageLoader
        });
        const blob = await canvasToBlob(result.canvas);
        const filename = buildExportFilename(currentTweet);
        downloadBlob(documentRef, blob, filename);
        setStatus(`Đã tải ${filename} · ${result.outputWidth}×${result.outputHeight}`, 'success');
      } catch (error) {
        setStatus(error.message || 'Không thể tạo ảnh PNG.', 'error');
      } finally {
        downloadButton.disabled = false;
        downloadButton.removeAttribute('aria-busy');
      }
    }

    function close() {
      if (!modal || modal.hidden) return;
      renderToken += 1;
      modal.hidden = true;
      modal.setAttribute('aria-hidden', 'true');
      documentRef.removeEventListener('keydown', onKeydown);
      if (triggerButton?.isConnected) triggerButton.focus({ preventScroll: true });
    }

    function onKeydown(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
        return;
      }
      if (event.key !== 'Tab' || !modal) return;
      const focusable = [...modal.querySelectorAll('button:not([disabled])')];
      if (!focusable.length) return;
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

    function createOptionButton(group, preset) {
      const button = element('button', 'xpro-export-option');
      button.type = 'button';
      if (group === 'aspect') {
        button.dataset.aspectPreset = preset.id;
        button.append(
          element('span', `xpro-export-aspect-icon is-${preset.id}`),
          element('span', '', preset.label)
        );
        button.addEventListener('click', () => {
          aspectPreset = preset.id;
          syncOptionState();
          void renderPreview();
        });
      } else if (group === 'template') {
        button.dataset.templatePreset = preset.id;
        button.append(
          element('span', `xpro-export-template-icon is-${preset.id}`),
          element('span', '', preset.label)
        );
        button.title = preset.description;
        button.addEventListener('click', () => {
          templatePreset = preset.id;
          syncOptionState();
          void renderPreview();
        });
      } else {
        button.dataset.backgroundPreset = preset.id;
        const swatch = element('span', `xpro-export-swatch is-${preset.id}`);
        button.append(swatch, element('span', '', preset.label));
        button.addEventListener('click', () => {
          backgroundPreset = preset.id;
          syncOptionState();
          void renderPreview();
        });
      }
      return button;
    }

    function buildModal() {
      modal = element('div', 'xpro-export-modal-overlay');
      modal.id = 'xpro-export-modal';
      modal.hidden = true;
      modal.setAttribute('aria-hidden', 'true');
      const dialog = element('section', 'xpro-export-modal');
      dialog.setAttribute('role', 'dialog');
      dialog.setAttribute('aria-modal', 'true');
      dialog.setAttribute('aria-labelledby', 'xproExportTitle');
      dialog.tabIndex = -1;

      const header = element('header', 'xpro-export-modal-header');
      const closeButton = element('button', 'xpro-export-modal-close');
      closeButton.type = 'button';
      closeButton.setAttribute('aria-label', 'Đóng trình xuất ảnh');
      closeButton.appendChild(createPathIcon(documentRef, 'M5.54 4.46 12 10.93l6.46-6.47 1.08 1.08L13.07 12l6.47 6.46-1.08 1.08L12 13.07l-6.46 6.47-1.08-1.08L10.93 12 4.46 5.54l1.08-1.08z', 20));
      const title = element('h2', 'xpro-export-modal-title', 'Xuất ảnh bài viết');
      title.id = 'xproExportTitle';
      const size = element('span', 'xpro-export-size');
      header.append(closeButton, title, size);

      const body = element('div', 'xpro-export-modal-body');
      const preview = element('div', 'xpro-export-preview');
      preview.appendChild(element('div', 'xpro-export-preview-stage'));
      const controls = element('aside', 'xpro-export-controls');
      const templateTitle = element('h3', 'xpro-export-control-title', 'Bố cục');
      const templateGroup = element('div', 'xpro-export-option-group is-template');
      Object.values(TEMPLATE_PRESETS).forEach((preset) => templateGroup.appendChild(createOptionButton('template', preset)));
      const aspectTitle = element('h3', 'xpro-export-control-title', 'Tỉ lệ');
      const aspectGroup = element('div', 'xpro-export-option-group');
      Object.values(ASPECT_PRESETS).forEach((preset) => aspectGroup.appendChild(createOptionButton('aspect', preset)));
      const backgroundTitle = element('h3', 'xpro-export-control-title', 'Nền');
      const backgroundGroup = element('div', 'xpro-export-option-group is-background');
      Object.values(BACKGROUND_PRESETS).forEach((preset) => backgroundGroup.appendChild(createOptionButton('background', preset)));
      const note = element('p', 'xpro-export-note', 'Ảnh và video poster được lấy từ bài viết đang hiển thị trên X.');
      controls.append(templateTitle, templateGroup, aspectTitle, aspectGroup, backgroundTitle, backgroundGroup, note);
      body.append(preview, controls);

      const footer = element('footer', 'xpro-export-modal-footer');
      const status = element('p', 'xpro-export-status', 'Chọn định dạng để xem trước.');
      status.setAttribute('role', 'status');
      status.setAttribute('aria-live', 'polite');
      const actions = element('div', 'xpro-export-modal-actions');
      const cancelButton = element('button', 'xpro-export-cancel', 'Hủy');
      cancelButton.type = 'button';
      const downloadButton = element('button', 'xpro-export-download');
      downloadButton.type = 'button';
      downloadButton.append(
        createPathIcon(documentRef, 'M12 3v10.59l3.3-3.3 1.4 1.42-5.7 5.7-5.7-5.7 1.4-1.42 3.3 3.3V3h2zm-8 16h16v2H4v-2z', 18),
        element('span', '', 'Tải PNG')
      );
      actions.append(cancelButton, downloadButton);
      footer.append(status, actions);
      dialog.append(header, body, footer);
      modal.appendChild(dialog);
      documentRef.body.appendChild(modal);

      closeButton.addEventListener('click', close);
      cancelButton.addEventListener('click', close);
      downloadButton.addEventListener('click', () => void downloadCurrentExport());
      modal.addEventListener('click', (event) => {
        if (event.target === modal) close();
      });
      return modal;
    }

    function open(tweet, button, openOptions) {
      if (!modal) buildModal();
      currentTweet = tweet;
      triggerButton = button || documentRef.activeElement;
      aspectPreset = openOptions?.aspectPreset || 'wide';
      templatePreset = openOptions?.templatePreset || 'classic';
      backgroundPreset = openOptions?.backgroundPreset || 'midnight';
      sessionImageLoader = getCachedImageLoader(openOptions?.imageLoader || settings.imageLoader);
      modal.dataset.xproTheme = detectTheme();
      modal.hidden = false;
      modal.setAttribute('aria-hidden', 'false');
      syncOptionState();
      documentRef.removeEventListener('keydown', onKeydown);
      documentRef.addEventListener('keydown', onKeydown);
      documentRef.defaultView?.requestAnimationFrame?.(() => modal.querySelector('.xpro-export-modal')?.focus());
      void renderPreview();
    }

    function destroy() {
      renderToken += 1;
      documentRef.removeEventListener('keydown', onKeydown);
      modal?.remove();
      modal = null;
    }

    return { open, close, destroy };
  }

  async function exportTweetAsPng(article, options) {
    const settings = options || {};
    const documentRef = settings.documentRef || globalThis.document;
    const baseUrl = documentRef.location?.origin || 'https://x.com';
    await revealFullTweetText(article, {
      MutationObserverClass: documentRef.defaultView?.MutationObserver
    });
    const tweet = extractTweetData(article, baseUrl);
    const rendered = await renderTweetToCanvas(tweet, { ...settings, documentRef });
    const blob = await canvasToBlob(rendered.canvas);
    const filename = buildExportFilename(tweet);
    if (settings.download !== false) downloadBlob(documentRef, blob, filename);
    return { ...rendered, tweet, blob, filename };
  }

  function createCameraIcon(documentRef) {
    const icon = documentRef.createElementNS('http://www.w3.org/2000/svg', 'svg');
    icon.setAttribute('width', '18');
    icon.setAttribute('height', '18');
    icon.setAttribute('viewBox', '0 0 24 24');
    icon.setAttribute('fill', 'none');
    icon.setAttribute('stroke', 'currentColor');
    icon.setAttribute('stroke-width', '2');
    icon.setAttribute('aria-hidden', 'true');
    const body = documentRef.createElementNS('http://www.w3.org/2000/svg', 'path');
    body.setAttribute('d', 'M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z');
    const lens = documentRef.createElementNS('http://www.w3.org/2000/svg', 'circle');
    lens.setAttribute('cx', '12');
    lens.setAttribute('cy', '13');
    lens.setAttribute('r', '3');
    icon.append(body, lens);
    return icon;
  }

  function createTweetExporterFeature(documentRef) {
    let controller = null;

    function injectExportButton(row) {
      if (!row || row.dataset.xproExportBtn) return;
      const hasTweetAction = row.querySelector([
        '[data-testid="reply"]',
        '[data-testid="retweet"]',
        '[data-testid="unretweet"]',
        '[data-testid="like"]',
        '[data-testid="unlike"]'
      ].join(', '));
      if (!hasTweetAction) return;
      row.dataset.xproExportBtn = 'true';

      const wrapper = documentRef.createElement('div');
      wrapper.className = 'xpro-export-btn-wrapper';
      const button = documentRef.createElement('button');
      button.type = 'button';
      button.className = 'xpro-export-btn';
      button.title = 'Xuất bài viết thành ảnh PNG 4K';
      button.setAttribute('aria-label', 'Xuất bài viết thành ảnh PNG 4K');
      button.appendChild(createCameraIcon(documentRef));
      wrapper.appendChild(button);

      button.addEventListener('click', async (event) => {
        event.preventDefault();
        event.stopPropagation();
        button.disabled = true;
        button.setAttribute('aria-busy', 'true');
        try {
          const article = row.closest('article');
          await revealFullTweetText(article, {
            MutationObserverClass: documentRef.defaultView?.MutationObserver
          });
          const tweet = extractTweetData(article, documentRef.location?.origin || 'https://x.com');
          controller.open(tweet, button);
        } catch (error) {
          console.error('[X-Pro Studio] Could not open Tweet Export:', error);
        } finally {
          button.disabled = false;
          button.removeAttribute('aria-busy');
        }
      });
      row.appendChild(wrapper);
    }

    return {
      id: 'tweet-exporter',
      isEnabled: (config) => Boolean(config.enableTweetExporter),
      start(context) {
        controller = createTweetExportController(documentRef);
        const stopObserving = context.dom.observe(ACTION_ROW_SELECTOR, injectExportButton, {
          rescanOnMutation: true
        });
        return () => {
          stopObserving();
          controller?.destroy();
          controller = null;
          documentRef.querySelectorAll('.xpro-export-btn-wrapper').forEach((node) => node.remove());
          documentRef.querySelectorAll(ACTION_ROW_SELECTOR).forEach((row) => {
            delete row.dataset.xproExportBtn;
          });
        };
      }
    };
  }

  return {
    EXPORT_WIDTH,
    EXPORT_HEIGHT,
    ASPECT_PRESETS,
    TEMPLATE_PRESETS,
    BACKGROUND_PRESETS,
    METRIC_SELECTORS,
    parseMetricValue,
    extractAuthor,
    extractTweetData,
    findShowMoreControl,
    revealFullTweetText,
    segmentGraphemes,
    wrapText,
    fitTextLayout,
    drawCoverImage,
    drawContainImage,
    drawMediaGallery,
    renderTweetToCanvas,
    canvasToBlob,
    buildExportFilename,
    exportTweetAsPng,
    createTweetExportController,
    createTweetExporterFeature
  };
});
