(function () {
  let settings = {
    hidePromotedAds: true,
    hideRightSidebar: true,
    hideViewCounts: false
  };

  const styleEl = document.createElement('style');
  styleEl.id = 'xpro-minimalist-cleaner-styles';
  (document.head || document.documentElement).appendChild(styleEl);

  function updateStyles() {
    let css = '';

    if (settings.hidePromotedAds) {
      css += `
        div[data-testid="placementTracking"],
        article:has(span:contains("Promoted")),
        article:has(svg path[d*="M19.498 3h-15c-1.381"]),
        div[aria-label*="Promoted"] {
          display: none !important;
        }
      `;
    }

    if (settings.hideRightSidebar) {
      css += `
        div[data-testid="sidebarColumn"] section[aria-label*="Who to follow"],
        div[data-testid="sidebarColumn"] div[aria-label*="Timeline: Trending"],
        div[data-testid="sidebarColumn"] div[aria-label*="What’s happening"] {
          display: none !important;
        }
      `;
    }

    if (settings.hideViewCounts) {
      css += `
        a[href*="/analytics"] {
          display: none !important;
        }
      `;
    }

    styleEl.textContent = css;
  }

  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get(settings).then((stored) => {
      settings = { ...settings, ...stored };
      updateStyles();
    });

    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local') {
        for (const key in changes) {
          if (settings.hasOwnProperty(key)) {
            settings[key] = changes[key].newValue;
          }
        }
        updateStyles();
      }
    });
  }
})();
