# ChatGPT Minimap

**Find a question you asked 50 messages ago.** Jump back to it, read one answer in focus, or pin it next to another answer for comparison.

[Download v0.2.0 for Chrome](https://github.com/Xielby/chatgpt-minimap/releases/download/v0.2.0/ChatGPT-Minimap-0.2.0.zip) · [Installation](#installation) · [简体中文](./README.zh-CN.md) · [MIT License](./LICENSE)

![Hover over the minimap to preview questions, search a sample chat, and compare breadth-first and depth-first search side by side.](./chatgpt-minimap.gif)

[View a still image](./chatgpt-minimap.png) · The demo uses a sample conversation and translated labels. **The v0.2.0 interface is in Chinese.**

## Installation

1. [Download the extension ZIP](https://github.com/Xielby/chatgpt-minimap/releases/download/v0.2.0/ChatGPT-Minimap-0.2.0.zip) and extract it into a folder you can keep. Requires Chrome 120 or later.
2. Open `chrome://extensions/` and turn on **Developer mode**.
3. Choose **Load unpacked** and select the folder containing `manifest.json`.
4. Save any drafts, wait for any response to finish, then refresh your ChatGPT tab. Open an existing conversation. Look for the short lines on the right.

You can also load this repository's root directory directly. No build step is required. To update, replace the files in the same folder, reload the extension, and refresh ChatGPT.

## Try it in a long conversation

| Task | How |
| --- | --- |
| Find an earlier question | Hover over a mark for a preview. Click to jump. Expand the rail to see the full list. |
| Search the outline | Type part of a question or chapter title and press **Enter**. Search covers indexed titles. |
| Read one exchange | Choose **单条阅读** and click a question. Press **Esc** to return to the thread. |
| Compare two answers | Choose **双栏对照** to pin the left pane. Select a second question for the right pane. Scroll each pane independently or swap them. |
| Hide the minimap | Click the extension icon in Chrome's toolbar. Click again to restore it. |

### Why are some questions missing?

ChatGPT can unload earlier messages as you scroll. Minimap keeps the questions it encounters in the current conversation. The counter shows how many it has indexed so far. An entry can keep its title even after the answer has been evicted from the cache.

- **补齐目录** checks the page's navigation for additional questions. **查看更早一段** moves back one section so the page can load more history.
- For a longer history, extract a ChatGPT data export and choose **补齐目录 → 导入本对话的 JSON**. Select `conversations.json` or the corresponding JSON parts, up to 100 MB per file. The extension reads the matching conversation and its active branch locally. Keep your export private.
- Cached answers support text, code, tables and common math. Use the original page for interactive content and attachments. The reading panes limit what you need to scroll through. ChatGPT still controls the initial load and response generation.

### Privacy and storage

The extension runs on `https://chatgpt.com/*` and requests the Chrome `storage` permission. It has no analytics or extension backend and sends no prompts. Displaying images from a live answer can cause the browser to request them again.

By default, a bounded per-tab cache can restore indexed messages after a refresh. Closing the tab or reloading the extension clears that temporary history. Display preferences are stored separately.

**… → 在本机记住此对话** opts one conversation into local IndexedDB storage. This copy has no extra encryption and can outlive the online conversation. Use **… → 清除本对话缓存** to remove it, especially on a shared computer.

### Optional integration

[Answer Bridge](https://github.com/Xielby/answer-bridge) is a separate extension. When both are enabled, live answers can use its original copy and reading controls in each pane. Cached answers offer Markdown text copying.

## Development

The root contains the unpacked Manifest V3 extension. The outline and reader live in `model.js`, `reader.js` and `view.js`. See `content.js` for live answers, `archive.js` for imports, and `history.js` and `action.js` for storage.

Build the small installation ZIP with Python 3.9 or newer. It includes the manifest, runtime files, installation instructions, the MIT license and dependency notices.

```sh
python3 package.py
```

To run the history regression test, use a temporary checkout with Node.js 22+ and Playwright. It launches an isolated Chromium profile and serves synthetic chat pages locally. No login is needed.

```sh
npm install --no-save --no-package-lock playwright@1.66.0
npx playwright install chromium
node history.test.cjs
```

## License

ChatGPT Minimap is released under the [MIT License](./LICENSE). Copyright © 2026 Xielby.

Bundled libraries include [KaTeX](./KaTeX-LICENSE.txt) and [markdown-it](./markdown-it-LICENSE.txt). Each retains its MIT notice.

ChatGPT Minimap is an independent browser extension and is unaffiliated with OpenAI.
