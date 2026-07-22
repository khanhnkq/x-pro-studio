(function () {
  let isEnabled = true;

  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get({ enableTweetExporter: true }).then((res) => {
      isEnabled = !!res.enableTweetExporter;
    });

    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local' && changes.enableTweetExporter !== undefined) {
        isEnabled = !!changes.enableTweetExporter.newValue;
      }
    });
  }

  const CAMERA_SVG = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/></svg>`;

  function watchTweets() {
    const observer = new MutationObserver(() => {
      if (!isEnabled) return;
      const actionRows = document.querySelectorAll('div[role="group"]');
      actionRows.forEach(injectExportButton);
    });

    observer.observe(document.body, { childList: true, subtree: true });
  }

  function injectExportButton(row) {
    if (!row || row.dataset.xproExportBtn) return;
    row.dataset.xproExportBtn = 'true';

    const btnWrapper = document.createElement('div');
    btnWrapper.className = 'xpro-export-btn-wrapper';
    btnWrapper.innerHTML = `
      <button type="button" class="xpro-export-btn" title="Export Tweet to Gradient Image (X-Pro Studio)">
        ${CAMERA_SVG}
      </button>
    `;

    const btn = btnWrapper.querySelector('button');
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      exportTweetAsImage(row.closest('article'));
    });

    row.appendChild(btnWrapper);
  }

  function exportTweetAsImage(article) {
    if (!article) return;

    const authorEl = article.querySelector('div[data-testid="User-Name"]');
    const textEl = article.querySelector('div[data-testid="tweetText"]');

    const authorName = authorEl ? authorEl.innerText.split('\n')[0] : 'X User';
    const handle = authorEl ? (authorEl.innerText.split('\n')[1] || '@user') : '@user';
    const text = textEl ? textEl.innerText : 'Tweet content';

    // Create Offscreen Canvas for HD Gradient Image Export
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 675;
    const ctx = canvas.getContext('2d');

    // 1. Draw Modern Mesh Gradient Background
    const gradient = ctx.createLinearGradient(0, 0, 1200, 675);
    gradient.addColorStop(0, '#0f172a');
    gradient.addColorStop(0.5, '#1e1b4b');
    gradient.addColorStop(1, '#31103f');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 1200, 675);

    // 2. Draw Card Glassmorphism Box
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.4)';
    ctx.shadowBlur = 30;
    ctx.shadowOffsetY = 15;

    ctx.fillStyle = '#16181C';
    ctx.beginPath();
    ctx.roundRect ? ctx.roundRect(100, 80, 1000, 515, 24) : ctx.rect(100, 80, 1000, 515);
    ctx.fill();
    ctx.restore();

    // 3. Draw Author Info
    ctx.fillStyle = '#F7F9F9';
    ctx.font = 'bold 36px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(authorName, 150, 160);

    ctx.fillStyle = '#71767B';
    ctx.font = '26px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText(handle, 150, 205);

    // 4. Draw Tweet Body Text
    ctx.fillStyle = '#F7F9F9';
    ctx.font = '32px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

    const words = text.split(' ');
    let line = '';
    let y = 280;
    const maxWidth = 900;
    const lineHeight = 46;

    for (let n = 0; n < words.length; n++) {
      const testLine = line + words[n] + ' ';
      const metrics = ctx.measureText(testLine);
      const testWidth = metrics.width;

      if (testWidth > maxWidth && n > 0) {
        ctx.fillText(line, 150, y);
        line = words[n] + ' ';
        y += lineHeight;
        if (y > 500) break; // Limit vertical height
      } else {
        line = testLine;
      }
    }
    ctx.fillText(line, 150, y);

    // 5. Draw Footer Watermark
    ctx.fillStyle = '#1D9BF0';
    ctx.font = 'bold 20px -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';
    ctx.fillText('⚡ Created with X-Pro Studio', 150, 540);

    // Trigger Instant PNG Download
    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `tweet_${authorName.replace(/\s+/g, '_')}_${Date.now()}.png`;
    a.click();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', watchTweets);
  } else {
    watchTweets();
  }
})();
