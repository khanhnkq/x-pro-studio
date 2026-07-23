(function () {
  const MODEL = 'gemini-3.5-flash-lite';
  const MAX_REPLY_LENGTH = 260;
  const EDITOR_SELECTOR = [
    'div[data-testid="tweetTextarea_0"][role="textbox"][contenteditable="true"]',
    'div[data-testid="tweetTextarea_0"] div[role="textbox"][contenteditable="true"]'
  ].join(', ');

  const TONES = {
    agreeable: {
      label: 'Agreeable',
      description: 'Support the idea and add one useful insight'
    },
    thoughtful: {
      label: 'Thoughtful question',
      description: 'Ask a specific question that moves the discussion forward'
    },
    witty: {
      label: 'Witty',
      description: 'Keep it clever, warm, and natural'
    },
    professional: {
      label: 'Professional',
      description: 'Add a concise, credible perspective'
    },
    tech_founder: {
      label: 'Builder',
      description: 'Reply with a practical founder or builder perspective'
    }
  };

  const ICONS = {
    sparkles: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3L12 3Z"/><path d="M5 3v4M3 5h4M19 17v4M17 19h4"/></svg>',
    chevron: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8 10 4 4 4-4"/></svg>',
    check: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>'
  };

  let userConfig = {
    geminiApiKey: '',
    aiTone: 'agreeable'
  };
  let openToneMenu = null;
  let activeRequest = null;
  let listenersAttached = false;

  function watchForReplyBoxes() {
    scanForEditors(document);

    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (node.nodeType !== 1) continue;
          scanForEditors(node);
        }
      }

      if (openToneMenu && !openToneMenu.anchor.isConnected) {
        closeMenu();
      }

      // X may mount the editor before its toolbar or replace only the toolbar.
      // A bounded rescan keeps the control attached across those React renders.
      scanForEditors(document);
    });

    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }

  function handleDocumentClick(event) {
    if (openToneMenu && !openToneMenu.menu.contains(event.target) && event.target !== openToneMenu.anchor) {
      closeMenu();
    }
  }

  function handleDocumentKeydown(event) {
    if (event.key === 'Escape') closeMenu();
  }

  function attachGlobalListeners() {
    if (listenersAttached) return;
    document.addEventListener('click', handleDocumentClick, true);
    document.addEventListener('keydown', handleDocumentKeydown);
    window.addEventListener('resize', closeMenu);
    window.addEventListener('scroll', closeMenu, true);
    listenersAttached = true;
  }

  function detachGlobalListeners() {
    if (!listenersAttached) return;
    document.removeEventListener('click', handleDocumentClick, true);
    document.removeEventListener('keydown', handleDocumentKeydown);
    window.removeEventListener('resize', closeMenu);
    window.removeEventListener('scroll', closeMenu, true);
    listenersAttached = false;
  }

  function startFeature(context) {
    userConfig = { ...userConfig, ...context.config };
    attachGlobalListeners();
    const stopObserving = context.dom.observe(EDITOR_SELECTOR, injectAIControl, {
      rescanOnMutation: true
    });

    return () => {
      stopObserving();
      if (activeRequest) activeRequest.abort();
      activeRequest = null;
      closeMenu();
      detachGlobalListeners();
      document.querySelectorAll('.xpro-ai-control, .xpro-ai-feedback').forEach((node) => node.remove());
      document.querySelectorAll(EDITOR_SELECTOR).forEach((editor) => {
        delete editor.dataset.xproAiInjected;
      });
    };
  }

  function onConfigChange(config, changes) {
    userConfig = { ...userConfig, ...config };
    if (!changes || changes.aiTone) {
      document.querySelectorAll('.xpro-ai-control').forEach(updateControlLabel);
    }
  }

  function scanForEditors(root) {
    if (root.matches && root.matches(EDITOR_SELECTOR)) {
      injectAIControl(root);
    }

    if (!root.querySelectorAll) return;
    root.querySelectorAll(EDITOR_SELECTOR).forEach(injectAIControl);
  }

  function injectAIControl(editor) {
    if (!editor) return;

    const toolbar = findNativeToolbar(editor);
    if (!toolbar) return;
    const actionRow = findNativeActionRow(toolbar);

    if (editor.dataset.xproAiInjected && toolbar.querySelector('.xpro-ai-control')) return;
    if (toolbar.querySelector('.xpro-ai-control')) {
      editor.dataset.xproAiInjected = 'true';
      return;
    }

    editor.dataset.xproAiInjected = 'true';

    const control = document.createElement('div');
    control.className = 'xpro-ai-control';
    control.innerHTML = `
      <button type="button" class="xpro-ai-native-btn xpro-ai-generate" aria-label="Generate AI reply" title="Generate AI reply">
        <span class="xpro-ai-icon">${ICONS.sparkles}</span>
      </button>
      <button type="button" class="xpro-ai-tone-btn" aria-label="Choose AI reply tone" aria-haspopup="menu" aria-expanded="false" title="Choose reply tone">
        ${ICONS.chevron}
      </button>
    `;

    const generateButton = control.querySelector('.xpro-ai-generate');
    const toneButton = control.querySelector('.xpro-ai-tone-btn');

    generateButton.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      generateReply(editor, getConfiguredTone(), control);
    });

    toneButton.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      toggleToneMenu(editor, toneButton, control);
    });

    const referenceButton = actionRow.querySelector('button:not(.xpro-ai-native-btn):not(.xpro-ai-tone-btn)');
    if (referenceButton) {
      const referenceHeight = Math.round(referenceButton.getBoundingClientRect().height);
      if (referenceHeight >= 28 && referenceHeight <= 44) {
        control.style.setProperty('--xpro-native-button-size', `${referenceHeight}px`);
      }
    }

    actionRow.appendChild(control);
    updateControlLabel(control);
  }

  function findNativeToolbar(editor) {
    const composer = editor.closest([
      'div[data-testid="tweetTextarea_0_Group"]',
      'div[data-testid="Inline-Reply"]',
      'div[role="dialog"]',
      'form',
      'div[data-testid="cellInnerOneOrMore"]'
    ].join(', '));

    return composer ? composer.querySelector('div[data-testid="toolBar"]') : null;
  }

  function findNativeActionRow(toolbar) {
    const nativeGroup = toolbar.querySelector('div[role="group"]');
    if (nativeGroup && nativeGroup.querySelector('button')) return nativeGroup;

    const firstButton = toolbar.querySelector('button');
    let candidate = firstButton ? firstButton.parentElement : null;

    while (candidate && candidate !== toolbar) {
      const display = window.getComputedStyle(candidate).display;
      const containsMultipleButtons = candidate.querySelectorAll('button').length > 1;
      if (containsMultipleButtons && (display === 'flex' || display === 'inline-flex')) {
        return candidate;
      }
      candidate = candidate.parentElement;
    }

    return toolbar;
  }

  function getConfiguredTone() {
    return TONES[userConfig.aiTone] ? userConfig.aiTone : 'agreeable';
  }

  function updateControlLabel(control) {
    const tone = TONES[getConfiguredTone()];
    const button = control.querySelector('.xpro-ai-generate');
    button.setAttribute('aria-label', `Generate ${tone.label.toLowerCase()} AI reply`);
    button.title = `AI reply · ${tone.label}`;
  }

  function toggleToneMenu(editor, anchor, control) {
    if (openToneMenu && openToneMenu.anchor === anchor) {
      closeMenu();
      return;
    }

    closeMenu();

    const menu = document.createElement('div');
    menu.className = 'xpro-ai-tone-menu';
    menu.setAttribute('role', 'menu');
    menu.setAttribute('aria-label', 'AI reply tone');

    const configuredTone = getConfiguredTone();
    menu.innerHTML = `
      <div class="xpro-ai-menu-heading">Reply tone</div>
      ${Object.entries(TONES).map(([id, tone]) => `
        <button type="button" class="xpro-ai-tone-option" role="menuitem" data-tone="${id}">
          <span class="xpro-ai-tone-copy">
            <span class="xpro-ai-tone-label">${tone.label}</span>
            <span class="xpro-ai-tone-description">${tone.description}</span>
          </span>
          <span class="xpro-ai-default-mark"${id === configuredTone ? '' : ' hidden'}>${ICONS.check}</span>
        </button>
      `).join('')}
    `;

    menu.addEventListener('click', (event) => {
      const option = event.target.closest('.xpro-ai-tone-option');
      if (!option) return;
      event.preventDefault();
      event.stopPropagation();

      const tone = option.dataset.tone;
      closeMenu();
      generateReply(editor, tone, control);
    });

    document.body.appendChild(menu);
    anchor.setAttribute('aria-expanded', 'true');
    openToneMenu = { menu, anchor };
    positionFloatingElement(menu, anchor);

    const firstOption = menu.querySelector('.xpro-ai-tone-option');
    if (firstOption) firstOption.focus({ preventScroll: true });
  }

  function closeMenu() {
    if (!openToneMenu) return;
    openToneMenu.anchor.setAttribute('aria-expanded', 'false');
    openToneMenu.menu.remove();
    openToneMenu = null;
  }

  function positionFloatingElement(element, anchor) {
    const rect = anchor.getBoundingClientRect();
    const width = Math.min(element.offsetWidth, window.innerWidth - 16);
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
    const top = Math.max(8, rect.top - element.offsetHeight - 8);
    element.style.left = `${left}px`;
    element.style.top = `${top}px`;
  }

  async function generateReply(editor, toneId, control) {
    if (!userConfig.geminiApiKey) {
      showFeedback(control, 'Add your Gemini API key in X-Pro Studio settings.', 'error');
      return;
    }

    if (activeRequest) activeRequest.abort();
    const request = new AbortController();
    activeRequest = request;

    closeMenu();
    setLoading(control, true);

    try {
      const context = extractTweetContext(editor);
      const draft = getEditorText(editor);
      const reply = await generateGeminiReply({
        ...context,
        draft,
        toneId,
        apiKey: userConfig.geminiApiKey,
        signal: request.signal
      });

      const inserted = await insertTextIntoXEditor(editor, reply);
      if (!inserted) {
        throw new Error('X did not accept the generated reply.');
      }

      editor.focus({ preventScroll: true });
    } catch (error) {
      if (error.name !== 'AbortError') {
        console.error('[X-Pro Studio] AI reply error:', error);
        showFeedback(control, error.message || 'Could not generate a reply. Try again.', 'error');
      }
    } finally {
      if (activeRequest === request) {
        activeRequest = null;
      }
      setLoading(control, false);
    }
  }

  function setLoading(control, isLoading) {
    control.classList.toggle('is-loading', isLoading);
    control.setAttribute('aria-busy', String(isLoading));
    control.querySelectorAll('button').forEach((button) => {
      button.disabled = isLoading;
    });
  }

  function showFeedback(control, message, type) {
    document.querySelectorAll('.xpro-ai-feedback').forEach((node) => node.remove());

    const feedback = document.createElement('div');
    feedback.className = `xpro-ai-feedback is-${type}`;
    feedback.setAttribute('role', type === 'error' ? 'alert' : 'status');
    feedback.textContent = message;
    document.body.appendChild(feedback);

    const anchor = control.querySelector('.xpro-ai-generate');
    positionFloatingElement(feedback, anchor);
    window.setTimeout(() => feedback.remove(), 4500);
  }

  function extractTweetContext(editor) {
    const candidates = [];
    const directArticle = editor.closest('article[data-testid="tweet"]');
    if (directArticle) candidates.push(directArticle);

    const dialog = editor.closest('div[role="dialog"]');
    if (dialog) {
      dialog.querySelectorAll('article[data-testid="tweet"], div[data-testid="tweet"]').forEach((tweet) => {
        if (!tweet.contains(editor)) candidates.push(tweet);
      });
    }

    const cell = editor.closest('div[data-testid="cellInnerOneOrMore"]');
    if (cell) {
      const tweet = cell.querySelector('article[data-testid="tweet"], div[data-testid="tweet"]');
      if (tweet) candidates.push(tweet);
    }

    const tweet = candidates.find((candidate) => candidate.querySelector('div[data-testid="tweetText"]'));
    if (!tweet) return { tweetText: '', authorName: '', authorHandle: '' };

    const textElement = tweet.querySelector('div[data-testid="tweetText"]');
    const authorElement = tweet.querySelector('div[data-testid="User-Name"]');
    const authorLines = authorElement ? authorElement.innerText.split('\n').map((line) => line.trim()).filter(Boolean) : [];

    return {
      tweetText: textElement ? textElement.innerText.trim() : '',
      authorName: authorLines[0] || '',
      authorHandle: authorLines.find((line) => line.startsWith('@')) || ''
    };
  }

  async function generateGeminiReply({ tweetText, authorName, authorHandle, draft, toneId, apiKey, signal }) {
    const tone = TONES[toneId] || TONES.agreeable;
    const prompt = `Write one natural X reply.

Post author: ${authorName || 'Unknown'} ${authorHandle || ''}
Post: ${tweetText || 'No post text was available.'}
${draft ? `Current draft to improve: ${draft}` : ''}
Tone: ${tone.label} — ${tone.description}

Requirements:
- Return only the reply text, with no quotes, labels, or markdown.
- Keep it under ${MAX_REPLY_LENGTH} characters.
- Be specific to the post. Add a real observation instead of paraphrasing it.
- Sound like a person on X: concise, conversational, and confident.
- Do not start with generic filler such as "So true", "Absolutely", or "Great point".
- Do not use hashtags, em dashes, or more than one emoji.
- Never repeat a sentence or the completed reply.`;

    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`, {
      method: 'POST',
      signal,
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey
      },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          maxOutputTokens: 120
        }
      })
    });

    if (!response.ok) {
      let apiMessage = '';
      try {
        const errorBody = await response.json();
        apiMessage = errorBody.error && errorBody.error.message ? errorBody.error.message : '';
      } catch (_) {
        apiMessage = '';
      }

      if (response.status === 429) throw new Error('Gemini rate limit reached. Try again shortly.');
      if (response.status === 400 || response.status === 401 || response.status === 403) {
        throw new Error('Gemini API key or request is invalid. Check extension settings.');
      }
      throw new Error(apiMessage || 'Gemini could not generate a reply.');
    }

    const data = await response.json();
    const rawReply = data.candidates && data.candidates[0] && data.candidates[0].content
      ? data.candidates[0].content.parts.map((part) => part.text || '').join('')
      : '';
    const reply = cleanGeneratedReply(rawReply);

    if (!reply) throw new Error('Gemini returned an empty reply. Try again.');
    return reply;
  }

  function cleanGeneratedReply(text) {
    let reply = String(text || '')
      .trim()
      .replace(/^```(?:text)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();

    if ((reply.startsWith('"') && reply.endsWith('"')) ||
        (reply.startsWith('“') && reply.endsWith('”'))) {
      reply = reply.slice(1, -1).trim();
    }

    reply = removeExactRepeatedReply(reply)
      .replace(/[ \t]+/g, ' ')
      .replace(/\n{3,}/g, '\n\n')
      .trim();

    if (Array.from(reply).length > MAX_REPLY_LENGTH) {
      const shortened = Array.from(reply).slice(0, MAX_REPLY_LENGTH - 1).join('');
      const lastSpace = shortened.lastIndexOf(' ');
      reply = `${shortened.slice(0, lastSpace > 180 ? lastSpace : shortened.length).trim()}…`;
    }

    return reply;
  }

  function removeExactRepeatedReply(text) {
    const reply = text.trim();

    for (const separator of ['', ' ', '\n', '\n\n']) {
      const contentLength = reply.length - separator.length;
      if (contentLength < 60 || contentLength % 2 !== 0) continue;

      const midpoint = contentLength / 2;
      const firstHalf = reply.slice(0, midpoint);
      const secondHalf = reply.slice(midpoint + separator.length);

      if (reply.slice(midpoint, midpoint + separator.length) === separator &&
          firstHalf === secondHalf) {
        return firstHalf.trim();
      }
    }

    return reply;
  }

  async function insertTextIntoXEditor(editor, text) {
    if (!editor || !text) return false;

    const editable = editor.matches('[role="textbox"][contenteditable="true"]')
      ? editor
      : editor.querySelector('div[role="textbox"][contenteditable="true"]');
    if (!editable) return false;

    editable.focus({ preventScroll: true });

    if (getEditorText(editable)) {
      const selection = window.getSelection();
      if (!selection) return false;

      const range = document.createRange();
      range.selectNodeContents(editable);
      selection.removeAllRanges();
      selection.addRange(range);
      document.dispatchEvent(new Event('selectionchange'));
      await nextFrame();
    }

    if (typeof DataTransfer === 'function' && typeof ClipboardEvent === 'function') {
      const clipboardData = new DataTransfer();
      clipboardData.setData('text/plain', text);
      editable.dispatchEvent(new ClipboardEvent('paste', {
        bubbles: true,
        cancelable: true,
        composed: true,
        clipboardData
      }));

      await nextFrame();
      if (getEditorText(editable) === text) return true;
    }

    if (typeof InputEvent !== 'function') return false;
    editable.dispatchEvent(new InputEvent('beforeinput', {
      bubbles: true,
      cancelable: true,
      composed: true,
      inputType: 'insertText',
      data: text
    }));

    await nextFrame();
    return getEditorText(editable) === text;
  }

  function getEditorText(editable) {
    return (editable.innerText || editable.textContent || '').trim();
  }

  function nextFrame() {
    return new Promise((resolve) => requestAnimationFrame(resolve));
  }

  const feature = {
    id: 'ai-reply',
    isEnabled: (config) => config.enableAiReply !== false,
    start: startFeature,
    onConfigChange
  };

  if (globalThis.XPro && typeof globalThis.XPro.registerFeature === 'function') {
    globalThis.XPro.registerFeature(feature);
  } else {
    const startLegacy = () => {
      attachGlobalListeners();
      watchForReplyBoxes();
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', startLegacy, { once: true });
    } else {
      startLegacy();
    }
  }
})();
