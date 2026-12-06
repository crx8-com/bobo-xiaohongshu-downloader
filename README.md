# BoBo RedDown - Xiaohongshu (RED) Watermark-Free Downloader & Media Archiver

<div align="center">

<p>
  <strong>English</strong> | <a href="README.zh-CN.md">简体中文</a>
</p>

[![CRX8 Ecosystem](https://img.shields.io/badge/Powered%20by-CRX8.com-2563eb?style=for-the-badge&logo=googlechrome&logoColor=white)](https://crx8.com)
[![Chrome Web Store](https://img.shields.io/badge/Chrome%20Web%20Store-Install%20Extension-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white)](https://chromewebstore.google.com/detail/hpdomiahmefpopmpgcihooocjolkggpl)
[![Microsoft Edge](https://img.shields.io/badge/Edge%20Add--ons-Install%20for%20Edge-0078d7?style=for-the-badge&logo=microsoftedge&logoColor=white)](https://microsoftedge.microsoft.com/addons/detail/d345eb42-2d3a-465d-854b-b0e42f3185a4)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg?style=for-the-badge)](https://opensource.org/licenses/MIT)

**[CRX8 (https://crx8.com)](https://crx8.com)** Official Open Source Project • The ultimate one-click HD watermark-free image, Live Photo, and 1080P/4K video extractor & media organizer for Xiaohongshu (Little Red Book).

[🌐 Official Site & Guides (TIHUB)](https://tihub.com/xhs-download) • [🧩 CRX8 Hub](https://crx8.com) • [🚀 Install from Chrome Web Store (Recommended)](https://chromewebstore.google.com/detail/hpdomiahmefpopmpgcihooocjolkggpl) • [⚡ Install from Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/d345eb42-2d3a-465d-854b-b0e42f3185a4)

</div>

---

> [!TIP]
> **🚀 Maintained & Adapted for 2026 Xiaohongshu Web Updates**: Solves broken legacy extensions, low-res WebP restrictions, intrusive watermarks, and missing Live Photo components! No need to install complex Python environments—extract original media directly inside your browser with 1 click.

---

### 💡 Quick Start (Choose Your Preferred Method)

| Method | Target Users | Key Highlights | Action |
| :--- | :--- | :--- | :--- |
| **🥇 Browser Extension (Recommended)** | Content Creators, E-commerce, Designers, Daily Users | **100% Success Rate**, zero setup, bypasses anti-scraping, Live Photo extraction, batch archiving | [👉 Install from Chrome Web Store](https://chromewebstore.google.com/detail/hpdomiahmefpopmpgcihooocjolkggpl) |
| **🥈 CLI Script** | Developers, Automation Engineers | Lightweight standalone Python script | Run `python3 cli_downloader.py <URL>` |

---

### 🆚 Feature Comparison

| Features | Legacy / Abandoned Extensions | BoBo RedDown (This Project) |
| :--- | :--- | :--- |
| **2026 XHS Web Compatibility** | ❌ Broken / White screen / Errors | ✅ **Actively maintained and updated** |
| **Image Resolution** | ⚠️ Compressed low-res WebP thumbnails | ✅ **Extracts uncompressed 4K raw images via CDN `fileId`** |
| **Live Photo Support** | ❌ Still image only | ✅ **Full fidelity: Still Frame + MOV Motion Video** |
| **Video Bitrate** | ⚠️ Standard quality (480P/720P) | ✅ **Prioritizes `originVideoKey` raw bitstream** |
| **Batch Organizing** | ❌ Manual one-by-one downloads | ✅ **Auto folder hierarchy by Post Title & Author** |
| **Privacy & Security** | ⚠️ Some send cookies to remote servers | ✅ **100% Local execution inside your browser sandbox** |

---

## 🌟 Key Features

- **Accurate Media Detection**: Scans exclusively from the active post—no unrelated feed noise, profile avatars, or icons.
- **Original CDN Direct Links**: Directly fetches uncompressed, raw lossless images.
- **Highest Quality Video Extraction**: Intelligently queries `originVideoKey` for maximum bitrate; falls back gracefully across H.265, H.264, EF5, and EF4 streams.
- **Live Photo Dual Extraction**: Extracts both the still frame and the embedded video component.
- **Smart Archiving & Deduplication**: Filter, preview, and batch pack entire galleries into organized directories.
- **100% Local & Privacy-First**: Operates strictly within your browser. No tokens or images are uploaded.

---

## 🚀 Installation

### Method 1: Official Stores (Recommended)
- [Chrome Web Store](https://chromewebstore.google.com/detail/hpdomiahmefpopmpgcihooocjolkggpl)
- [Microsoft Edge Add-ons](https://microsoftedge.microsoft.com/addons/detail/d345eb42-2d3a-465d-854b-b0e42f3185a4)

### Method 2: Developer Mode (Load Unpacked)
1. Open `chrome://extensions/` or `edge://extensions/`.
2. Enable **Developer mode** in the top right corner.
3. Click **Load unpacked** and select the root directory of this repository.
4. Navigate to any Xiaohongshu note and click the extension icon.

### Method 3: Command Line Script
```bash
python3 cli_downloader.py "https://www.xiaohongshu.com/explore/xxxxxxxx"
```

---

## 📖 How it Works

The extension prioritizes state-based data over fragile DOM parsing:

```text
Active Note URL -> Note ID -> window.__INITIAL_STATE__ -> Image fileId / Video originVideoKey -> Lossless CDN Download
```

---

## 📁 Repository Structure

```text
波波小红书原图和视频下载/
├── cli_downloader.py   # Lightweight CLI demo downloader
├── manifest.json       # Chrome Manifest V3 configuration
├── content.js          # Isolated environment message handler
├── page-bridge.js      # Main world script (reads __INITIAL_STATE__)
├── background.js       # Service worker background download manager
├── popup.html / .js    # Popup download UI
├── options.html / .js  # Settings & customizable folder templates
├── icons/               # Multi-resolution icons
└── README.md           # Documentation
```

---

## ⚖️ Disclaimer

This tool is intended strictly for personal study, educational research, and authorized archiving of content. Please adhere to Xiaohongshu's Terms of Service and intellectual property laws. Do not use for unauthorized mass scraping or commercial copyright infringement.
