(function () {
  let userConfig = {
    geminiApiKey: '',
    aiTone: 'agreeable'
  };

  // Load configuration
  if (typeof chrome !== 'undefined' && chrome.storage && chrome.storage.local) {
    chrome.storage.local.get(userConfig).then((stored) => {
      userConfig = { ...userConfig, ...stored };
    });

    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === 'local') {
        for (const key in changes) {
          userConfig[key] = changes[key].newValue;
        }
      }
    });
  }

  // X Native SVG Icon Set (24x24 Vector Stroke)
  const SVG_ICONS = {
    sparkles: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/><path d="M5 3v4M3 5h4M19 17v4M17 19h4"/></svg>`,
    thumbsUp: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M7 10v12M15 5.88 14 10h5.83a2 2 0 0 1 1.92 2.56l-2.33 8A2 2 0 0 1 17.5 22H4a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2h2.76a2 2 0 0 0 1.79-1.11L12 2h0a3.13 3.13 0 0 1 3 3.88Z"/></svg>`,
    question: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
    laugh: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M8 14s1.5 2 4 2 4-2 4-2"/><line x1="9" y1="9" x2="9.01" y2="9"/><line x1="15" y1="9" x2="15.01" y2="9"/></svg>`,
    briefcase: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>`
  };

  // Start watching DOM for X Reply Textareas
  function watchForReplyBoxes() {
    const findAndInjectReplyBoxes = (root = document) => {
      const textareas = root.querySelectorAll(
        'div[data-testid="tweetTextarea_0"][contenteditable="true"], ' +
        'div[data-testid="tweetTextarea_0"] div[role="textbox"][contenteditable="true"]'
      );

      textareas.forEach((textarea) => {
        injectAIReplyToolbar(textarea);
      });
    };

    const observer = new MutationObserver(() => {
      findAndInjectReplyBoxes();
    });

    observer.observe(document.body, { childList: true, subtree: true });
    findAndInjectReplyBoxes();
  }

  function injectAIReplyToolbar(textarea) {
    if (!textarea || textarea.dataset.xproInjected) return;

    // Find parent toolbar container
    const toolBarContainer = textarea.closest('div[data-testid="cellInnerOneOrMore"], div[role="dialog"], form, div[data-testid="tweetTextarea_0_Group"], div[data-testid="Inline-Reply"]');
    if (!toolBarContainer) return;

    if (toolBarContainer.querySelector('.xpro-ai-toolbar')) {
      textarea.dataset.xproInjected = 'true';
      return;
    }

    textarea.dataset.xproInjected = 'true';

    let targetActionsRow = toolBarContainer.querySelector('div[data-testid="toolBar"]');
    if (!targetActionsRow) {
      targetActionsRow = textarea.parentElement;
    }

    const aiBar = document.createElement('div');
    aiBar.className = 'xpro-ai-toolbar';

    const buttons = [
      { id: 'suggest', label: 'AI Reply', icon: SVG_ICONS.sparkles, tone: 'agreeable' },
      { id: 'agree', label: 'Agree', icon: SVG_ICONS.thumbsUp, tone: 'agreeable' },
      { id: 'question', label: 'Ask', icon: SVG_ICONS.question, tone: 'thoughtful' },
      { id: 'witty', label: 'Witty', icon: SVG_ICONS.laugh, tone: 'witty' },
      { id: 'pro', label: 'Pro', icon: SVG_ICONS.briefcase, tone: 'professional' }
    ];

    buttons.forEach((btn) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'xpro-ai-btn';
      b.innerHTML = `${btn.icon}<span>${btn.label}</span>`;
      b.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        handleAIReplyGeneration(textarea, btn.tone, b);
      });
      aiBar.appendChild(b);
    });

    if (targetActionsRow) {
      targetActionsRow.parentNode.insertBefore(aiBar, targetActionsRow);
    }
  }

  async function handleAIReplyGeneration(textarea, tone, btnEl) {
    if (!userConfig.geminiApiKey) {
      alert('[X-Pro Studio] Please enter your free Gemini API Key in the X-Pro Studio extension popup!');
      return;
    }

    const originalText = btnEl.innerHTML;
    btnEl.innerHTML = `${SVG_ICONS.sparkles}<span>Thinking...</span>`;
    btnEl.disabled = true;

    try {
      // Extract target tweet text
      const tweetElement = textarea.closest('article, div[data-testid="tweet"]') || document.querySelector('article[data-testid="tweet"]');
      let tweetText = '';
      let authorName = '';

      if (tweetElement) {
        const textEl = tweetElement.querySelector('div[data-testid="tweetText"]');
        if (textEl) tweetText = textEl.innerText;

        const authorEl = tweetElement.querySelector('div[data-testid="User-Name"]');
        if (authorEl) authorName = authorEl.innerText.split('\n')[0];
      }

      const replyText = await generateGeminiReply(tweetText, authorName, tone, userConfig.geminiApiKey);
      if (replyText) {
        const inserted = await insertTextIntoXEditor(textarea, replyText);
        if (!inserted) {
          throw new Error('X reply editor rejected the generated text');
        }
      }
    } catch (err) {
      console.error('[X-Pro Studio] Gemini API error:', err);
      alert('[X-Pro Studio] Failed to generate AI reply. Check your Gemini API Key in popup settings.');
    } finally {
      btnEl.innerHTML = originalText;
      btnEl.disabled = false;
    }
  }

  async function generateGeminiReply(tweetText, authorName, tone, apiKey) {
    const prompt = `You are writing a sharp, engaging X.com (Twitter) reply.
Target Author: ${authorName || 'a creator'}
Target Tweet: "${tweetText || 'interesting post'}"
Reply Tone Style: ${tone}

Rules:
1. Keep the reply under 220 characters.
2. Match natural human Twitter vibe (authentic, insightful, no robotic cliché).
3. Do NOT use hashtags unless relevant.
4. Output ONLY the raw reply text. No quotes.`;

    const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent?key=${apiKey}`;

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.7,
          maxOutputTokens: 100
        }
      })
    });

    if (!res.ok) {
      throw new Error(`API responded with status ${res.status}`);
    }

    const data = await res.json();
    if (data.candidates && data.candidates[0] && data.candidates[0].content) {
      return removeExactRepeatedReply(data.candidates[0].content.parts[0].text);
    }
    return null;
  }

  function removeExactRepeatedReply(text) {
    const reply = text.trim();

    // Defensive guard for an occasional model response containing the same
    // completed reply twice. Only collapse substantial, exactly equal halves.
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

  async function insertTextIntoXEditor(textarea, text) {
    if (!textarea || !text) return false;

    // Always write through X's actual editing host. Writing into one of its
    // DraftJS child blocks changes the DOM without updating the editor state,
    // which leaves the text looking like a placeholder.
    const editable = textarea.matches('[role="textbox"][contenteditable="true"]')
      ? textarea
      : textarea.querySelector('div[role="textbox"][contenteditable="true"]');

    if (!editable) return false;

    editable.focus({ preventScroll: true });

    // Keep DraftJS' selection in sync when replacing an existing suggestion.
    if (editable.textContent.trim()) {
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(editable);
      selection.removeAllRanges();
      selection.addRange(range);
      document.dispatchEvent(new Event('selectionchange'));
      await nextFrame();
    }

    // A synthetic paste has no browser default action, so only X's controlled
    // editor updates its state. execCommand('insertText') is intentionally not
    // used here: Chromium mutates the DOM and DraftJS applies the same input a
    // second time, producing two replies joined together.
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

    // Fallback for a future X editor which does not handle synthetic paste.
    // This event also has no native DOM insertion, avoiding the double-write.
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

  // Initialize
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', watchForReplyBoxes);
  } else {
    watchForReplyBoxes();
  }
})();
