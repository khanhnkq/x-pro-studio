# X-Pro Studio 🚀 (Smart AI Reply & Toolkit for X.com)

[![Manifest V3](https://img.shields.io/badge/Manifest-V3-brightgreen.svg)](https://developer.chrome.com/docs/extensions/mv3/intro/)
[![Gemini 3.5 Flash Lite](https://img.shields.io/badge/AI%20Model-Gemini%203.5%20Flash%20Lite-1D9BF0.svg)](https://aistudio.google.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

> **X-Pro Studio** is a high-performance **Chrome Extension (Manifest V3)** designed for X.com (Twitter) power users, creators, and founders. Features include **Instant Smart AI Reply Generator (Gemini 3.5 Flash Lite)**, **Minimalist Focus Mode UI Cleaner**, **Best Tweets Profile Sidebar (Twemex Alternative)**, and **1-Click Tweet Canvas Exporter**.

> Roadmap: [X-Pro Studio Pro — All-in-One](x-pro-studio-pro-roadmap.md)

---

## ✨ Features Breakdown

### 1. 🤖 Smart AI Reply Generator (Gemini 3.5 Flash Lite)
- **Native X Injected Toolbar**: Injects an ultra-clean floating toolbar directly into X reply boxes matching X's native 24x24 vector SVG icon set & Chirp typography.
- **200ms Ultra-Fast AI Responses**: Powered by Google's `gemini-3.5-flash-lite` API endpoint.
- **Preset Action Toggles**: 
  - `✨ AI Reply`: Context-aware intelligent suggestion.
  - `👍 Agree`: Agreeable & insightful perspective.
  - `❓ Ask`: Thoughtful follow-up question.
  - `😂 Witty`: Humorous & engaging response.
  - `💼 Pro`: Professional insight.
- **BYOK (Bring Your Own Key)**: Connect your own free Google Gemini API Key from Google AI Studio. 100% free with no monthly subscription fees!

### 2. 🧹 Minimalist Focus Mode (UI Cleaner)
- **Hide Promoted Ads**: Blocks paid sponsored posts from your timeline.
- **Hide Right Sidebar Distractions**: Removes "Trends" and "Who to follow" sections for a distraction-free experience.
- **Hide View Counts**: Removes vanity metric view numbers under tweets.

### 3. 🔍 Best Tweets Profile Sidebar (Twemex Alternative)
- **Discover Top Content**: Adds a `🔥 Best Tweets` native pill button when viewing any user's profile (`x.com/username`).
- **Profile Insights Modal**: Instantly surfaces top-performing tweets and engagement metrics.

### 4. 📸 1-Click Tweet Canvas Exporter
- **Export High-Res PNG Images**: Adds a camera icon `📷` to tweet action rows.
- **Gradient Backgrounds**: Converts any tweet into a 4K PNG card with mesh gradient backgrounds for instant sharing to LinkedIn, Instagram, or Discord.

---

## 📦 Installation Guide

1. **Clone or Download the Repository:**
   ```bash
   git clone https://github.com/khanhnkq/x-pro-studio.git
   ```
2. **Load into Google Chrome (or Brave / Edge / Arc):**
   - Open your browser and navigate to `chrome://extensions/`
   - Enable **Developer mode** in the top-right corner.
   - Click **Load unpacked**.
   - Select the `/Users/nguyenkimquockhanh/Desktop/x-pro-studio` project folder.
3. **Configure API Key:**
   - Get a free API Key from [Google AI Studio](https://aistudio.google.com/app/apikey).
   - Click the X-Pro Studio extension icon in your browser toolbar and paste your API key.

---

## 📂 Project Structure

```
x-pro-studio/
├── manifest.json            # Chrome Manifest V3 Configuration
├── background/
│   └── service-worker.js    # Config migration & runtime message router
├── core/
│   ├── config.js            # Shared schema, defaults & validation
│   ├── messaging.js         # Popup/content/background message bus
│   └── storage.js           # Versioned Chrome storage adapter
├── popup/
│   ├── popup.html           # X Native Dark Mode Settings Interface
│   ├── popup.css            # X Design System (Chirp font, #000000 Pitch Black)
│   └── popup.js             # Storage Sync & Gemini API Key Manager
├── content/
│   ├── core/                # Shared DOM adapter & feature registry
│   ├── bootstrap.js         # Starts the content runtime
│   ├── ai-reply-injector.js # Smart AI Reply Engine (gemini-3.5-flash-lite & SVG Icons)
│   ├── minimalist-cleaner.js# Focus Mode UI Cleaner & Ad Blocker
│   ├── profile-sidebar.js   # Twemex-style Best Tweets Profile Sidebar
│   ├── tweet-exporter.js    # 1-Click Tweet to Gradient PNG Canvas Exporter
│   └── styles.css           # Native X Injected Elements Styling
├── icons/                   # SVG & PNG Icons (16px, 48px, 128px)
├── x-pro-studio-pro-roadmap.md # Versioned all-in-one roadmap
└── README.md                # Project Documentation
```

---

## 📝 License & Author

- **Author:** [khanhnkq](https://github.com/khanhnkq)
- **License:** MIT License. Pull Requests and Contributions are welcome!
