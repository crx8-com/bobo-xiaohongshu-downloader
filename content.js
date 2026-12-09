(function () {
  const IS_ZH = /^zh\b/i.test((typeof chrome !== "undefined" && chrome.i18n?.getUILanguage?.()) || navigator.language || "zh");
  const t = (zh, en) => (IS_ZH ? zh : en);
  const IMAGE_HOSTS = ["xhscdn.com", "xhscdn.net"];
  let noteData = null;
  let quickButton;

  async function reportLog(level, message, details = null) {
    try {
      const now = new Date();
      const timeStr = `${now.getHours().toString().padStart(2, "0")}:${now.getMinutes().toString().padStart(2, "0")}:${now.getSeconds().toString().padStart(2, "0")}.${now.getMilliseconds().toString().padStart(3, "0")}`;
      const { diagnosticLogs = [] } = await chrome.storage.local.get({ diagnosticLogs: [] });
      diagnosticLogs.push({
        time: timeStr,
        scope: "content",
        level,
        message,
        ...(details ? { details } : {})
      });
      if (diagnosticLogs.length > 120) diagnosticLogs.splice(0, diagnosticLogs.length - 120);
      await chrome.storage.local.set({ diagnosticLogs });
    } catch {}
  }

  const bridge = document.createElement("script");
  bridge.src = chrome.runtime.getURL("page-bridge.js");
  bridge.onload = () => bridge.remove();
  (document.head || document.documentElement).appendChild(bridge);

  window.addEventListener("BOBO_NOTE_DATA", (event) => {
    noteData = event.detail || null;
    updateQuickButton();
    if (noteData) {
      const mediaList = noteData.media || [];
      const imgCount = mediaList.filter((m) => m.type === "image").length;
      const vidCount = mediaList.filter((m) => m.type === "video").length;
      const hasHeic = mediaList.some((m) => /\.heic(\?|$)/i.test(m.url || ""));
      reportLog("info", `获取到笔记数据 [${noteData.noteId}]`, {
        title: noteData.title?.slice(0, 50),
        images: imgCount,
        videos: vidCount,
        hasHeic,
        debug: event.detail?.debugInfo || null
      });
    }
  });

  function updateQuickButton() {
    if (!quickButton) return;
    quickButton.disabled = !noteData;
    if (!quickButton.disabled) quickButton.textContent = t("波波下载助手 · 下载本篇", "BoBo · Save Post");
  }

  let quickButtonSettings = {
    showQuickButton: true,
    quickButtonPosition: "top-right"
  };

  function applyQuickButtonPosition() {
    if (!quickButton) return;
    if (!quickButtonSettings.showQuickButton) {
      quickButton.style.display = "none";
      return;
    }
    quickButton.style.display = "block";
    if (quickButtonSettings.quickButtonPosition === "bottom-right") {
      Object.assign(quickButton.style, {
        top: "auto",
        bottom: "36px",
        right: "24px",
        left: "auto"
      });
    } else {
      Object.assign(quickButton.style, {
        top: "88px",
        bottom: "auto",
        right: "24px",
        left: "auto"
      });
    }
  }

  function imageExtFromUrl(url) {
    try {
      const cleanPath = new URL(url).pathname.split("!")[0];
      const match = cleanPath.match(/\.(jpe?g|png|webp|gif|heic|heif)$/i);
      return match ? match[1].toLowerCase() : "jpg";
    } catch {
      return String(url || "").split("!")[0].match(/\.(jpe?g|png|webp|gif|heic|heif)(?:\?|$)/i)?.[1]?.toLowerCase() || "jpg";
    }
  }

  function formatQuickFilename(item, index, cfg, forceOriginal = false) {
    let ext = "jpg";
    if (item.type === "video") {
      ext = "mp4";
    } else if (cfg.imageFormat === "original" || forceOriginal) {
      ext = imageExtFromUrl(item.url);
      if (ext === "jpg" && item.isLivePhoto) ext = "heic";
    } else {
      ext = cfg.imageFormat;
    }
    const values = {
      prefix: cfg.filenamePrefix || "xiaohongshu",
      type: item.type === "video" ? "video" : "image",
      index: String(index + 1).padStart(2, "0"),
      title: cfg.includeTitle ? item.title || "note" : "",
      author: cfg.includeAuthor ? item.author || "author" : "",
      ext
    };
    const liveTag = item.isLivePhoto ? (item.type === "video" ? "_live" : "_cover") : "";
    const raw = (cfg.filenameTemplate || "{prefix}_{index}").replace(/\{(prefix|type|index|title|author|ext)\}/g, (_, key) => values[key]);
    return `${raw.replace(/[\\/:*?"<>|]/g, "_")}${liveTag}.${ext}`;
  }

  function selectQuickCandidates(item, cfg) {
    if (item.type !== "video" || !item.qualityCandidates) return item.candidates || [item.url];
    const preferred = item.qualityCandidates[cfg.videoQuality] || [];
    return [...new Set([...preferred, ...(item.candidates || [])])];
  }

  async function convertQuickImage(item, cfg) {
    if (item.type !== "image" || !cfg.imageFormat || cfg.imageFormat === "original") return null;
    let webpUrl = item.previewUrl || item.url || "";
    if (webpUrl && !webpUrl.includes("!")) webpUrl = `${webpUrl}!nd_dft_wlteh_webp_3`;
    const sources = [...new Set([webpUrl, item.previewUrl, ...(item.candidates || []), item.url].filter(Boolean))];
    for (const src of sources) {
      try {
        const res = await fetch(src);
        const blob = await res.blob();
        const bitmap = await createImageBitmap(blob);
        const canvas = document.createElement("canvas");
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        canvas.getContext("2d").drawImage(bitmap, 0, 0);
        const mime = cfg.imageFormat === "jpg" ? "image/jpeg" : `image/${cfg.imageFormat}`;
        const output = await new Promise((resolve) => canvas.toBlob(resolve, mime, cfg.imageFormat === "jpg" ? 0.95 : undefined));
        if (!output) continue;
        return await new Promise((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.readAsDataURL(output);
        });
      } catch {}
    }
    return null;
  }

  function createQuickButton() {
    if (quickButton || !/^\/(explore|discovery\/item)\//.test(location.pathname)) return;
    quickButton = document.createElement("button");
    quickButton.type = "button";
    quickButton.textContent = t("波波下载助手 · 等待笔记", "BoBo · Waiting…");
    quickButton.setAttribute("aria-label", t("波波小红书下载助手：下载当前笔记", "BoBo RedNote Downloader: Save current post"));
    Object.assign(quickButton.style, {
      position: "fixed", zIndex: "2147483647",
      border: "0", borderRadius: "999px", padding: "11px 16px",
      background: "linear-gradient(135deg,#ff5a69,#e93555)", color: "#fff",
      boxShadow: "0 8px 24px rgba(233,53,85,.28)", cursor: "pointer",
      font: "600 14px -apple-system,BlinkMacSystemFont,'Segoe UI','PingFang SC',sans-serif",
      transition: "top .25s ease, bottom .25s ease, opacity .2s ease"
    });
    quickButton.addEventListener("click", async () => {
      const cfg = await chrome.storage.local.get({
        filenamePrefix: "xiaohongshu",
        filenameTemplate: "{prefix}_{index}",
        imageFormat: "jpg",
        videoQuality: "original",
        includeLivePhoto: true,
        allowDuplicates: true,
        includeTitle: false,
        includeAuthor: false
      });
      const allResources = collect();
      const resources = allResources.filter((item) => cfg.includeLivePhoto || !(item.isLivePhoto && item.type === "video"));
      if (!resources.length) {
        quickButton.textContent = t("请先等待媒体加载", "Wait for media to load");
        setTimeout(updateQuickButton, 1800);
        return;
      }
      quickButton.disabled = true;
      quickButton.textContent = t(`波波下载助手 · 正在准备 ${resources.length} 项`, `BoBo · Preparing ${resources.length} item(s)…`);
      const jobs = [];
      for (let i = 0; i < resources.length; i++) {
        const item = resources[i];
        const converted = await convertQuickImage(item, cfg);
        const candidates = selectQuickCandidates(item, cfg);
        jobs.push({
          url: converted || candidates[0],
          candidates,
          dataUrl: converted,
          filename: formatQuickFilename(item, i, cfg, !converted),
          type: item.type,
          isLivePhoto: item.isLivePhoto
        });
      }
      quickButton.textContent = t(`波波下载助手 · 正在下载 ${jobs.length} 项`, `BoBo · Saving ${jobs.length} item(s)…`);
      const response = await chrome.runtime.sendMessage({
        type: "BOBO_DOWNLOAD_BATCH",
        jobs,
        allowDuplicates: cfg.allowDuplicates
      });
      quickButton.textContent = response?.ok
        ? t("波波下载助手 · 已加入下载", "BoBo · Added to downloads")
        : t("下载失败，请打开扩展面板", "Failed, open extension popup");
      setTimeout(updateQuickButton, 2200);
    });
    document.documentElement.appendChild(quickButton);
    applyQuickButtonPosition();
    updateQuickButton();
  }

  chrome.storage.local.get(quickButtonSettings).then((cfg) => {
    quickButtonSettings = { ...quickButtonSettings, ...cfg };
    applyQuickButtonPosition();
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    let changed = false;
    if (changes.showQuickButton !== undefined) {
      quickButtonSettings.showQuickButton = !!changes.showQuickButton.newValue;
      changed = true;
    }
    if (changes.quickButtonPosition !== undefined) {
      quickButtonSettings.quickButtonPosition = changes.quickButtonPosition.newValue || "top-right";
      changed = true;
    }
    if (changed) applyQuickButtonPosition();
  });

  function isMediaUrl(value) {
    if (!value || !/^https?:\/\//i.test(value)) return false;
    try {
      const url = new URL(value);
      return IMAGE_HOSTS.some((host) => url.hostname.endsWith(host)) ||
        /\.(jpe?g|png|webp|gif|heic|heif|mp4|mov)(\?|$)/i.test(url.pathname);
    } catch {
      return false;
    }
  }

  function cleanImageCandidate(value) {
    if (!isMediaUrl(value)) return [];
    const result = [value];
    try {
      const url = new URL(value);
      if (/\.(jpe?g|png|webp)$/i.test(url.pathname) && url.pathname.includes("!")) {
        const original = new URL(url);
        original.pathname = original.pathname.split("!")[0];
        result.unshift(original.toString());
      }
    } catch {}
    return [...new Set(result)];
  }

  function addResource(map, url, type, element) {
    for (const candidate of cleanImageCandidate(url)) {
      const key = mediaKey(candidate, type);
      const current = map.get(key);
      if (!current || mediaScore(candidate, type) > mediaScore(current.url, type)) {
        map.set(key, {
          url: candidate,
          type,
          width: element?.naturalWidth || element?.videoWidth || 0,
          height: element?.naturalHeight || element?.videoHeight || 0,
          title: document.title || "小红书资源"
        });
      }
    }
  }

  function mediaKey(value, type) {
    try {
      const url = new URL(value);
      if (type === "image") return `image:${url.pathname.split("!")[0]}`;
      return `video:${url.pathname}`;
    } catch {
      return `${type}:${value}`;
    }
  }

  function mediaScore(value, type) {
    if (type !== "image") return value.length;
    return value.includes("!") ? 0 : 10;
  }

  function mediaCount(root) {
    return root.querySelectorAll("img, video, source").length;
  }

  function findNoteRoot() {
    const preferredSelectors = [
      "[data-note-id]",
      "#noteContainer",
      "#note-container",
      ".note-container",
      ".note-detail",
      "[class*='note-detail']",
      "[class*='noteDetail']",
      "[class*='note-content']",
      "[class*='noteContent']"
    ];

    // 详情弹层或笔记详情页通常会有明确的 note 容器，优先使用它。
    for (const selector of preferredSelectors) {
      const candidates = [...document.querySelectorAll(selector)]
        .filter((node) => mediaCount(node) > 0 && node !== document.body && node !== document.documentElement);
      if (candidates.length) {
        return candidates.sort((a, b) => mediaCount(b) - mediaCount(a))[0];
      }
    }

    // 兜底：从当前视口中最大的媒体元素向上找一个“媒体数量有限”的共同容器。
    // 这样可以覆盖页面结构变化，但不会退回到扫描整个 document。
    const media = [...document.querySelectorAll("img, video")]
      .filter((node) => node.getBoundingClientRect().width > 120 && node.getBoundingClientRect().height > 120)
      .sort((a, b) => (b.getBoundingClientRect().width * b.getBoundingClientRect().height) - (a.getBoundingClientRect().width * a.getBoundingClientRect().height));
    const anchor = media[0];
    if (!anchor) return null;

    let node = anchor.parentElement;
    while (node && node !== document.body) {
      const count = mediaCount(node);
      const rect = node.getBoundingClientRect();
      if (count >= 1 && count <= 12 && rect.width >= 280 && rect.height >= 180) return node;
      node = node.parentElement;
    }
    return null;
  }

  function collect() {
    const map = new Map();

    // 首选页面状态中的当前笔记数据。这是参考项目使用的核心方式，
    // 可以天然排除推荐流、头像和导航图片。
    if (noteData?.media?.length) {
      noteData.media.forEach((item) => {
        const url = item.candidates?.[0] || item.url;
        if (!url) return;
        const key = item.mediaId || mediaKey(url, item.type);
        if (!map.has(key)) {
          map.set(key, {
            url,
            previewUrl: item.previewUrl || "",
            candidates: item.candidates || [url],
            qualityCandidates: item.qualityCandidates || null,
            type: item.type,
            width: item.width || 0,
            height: item.height || 0,
            bytes: item.bytes || 0,
            duration: item.duration || 0,
            quality: item.quality || "",
            isLivePhoto: !!item.isLivePhoto,
            isVideoCover: !!item.isVideoCover,
            title: noteData.title || document.title || "小红书资源",
            author: noteData.author || "",
          });
        }
      });
      // 如果已通过状态树解析出视频，直接返回；若未解析出视频，继续向下探测当前笔记容器中动态挂载的实况视频播放器
      if ([...map.values()].some((m) => m.type === "video")) {
        return [...map.values()].filter((item) => item.url.length < 3000);
      }
    }

    const root = findNoteRoot() || document;
    if (!noteData?.media?.length && !findNoteRoot()) return [];

    // 扫描页面上的 video 标签（特别适用于实况图在鼠标悬停或自动播放时动态挂载的 video 流）
    root.querySelectorAll("video").forEach((video, vIdx) => {
      const src = video.currentSrc || video.src;
      if (src && isMediaUrl(src)) {
        const key = `video:live:${vIdx}:${pathFromUrl(src)}`;
        if (!map.has(key) && ![...map.values()].some((m) => m.url === src)) {
          map.set(key, {
            url: src,
            previewUrl: "",
            candidates: [src],
            type: "video",
            width: video.videoWidth || 0,
            height: video.videoHeight || 0,
            quality: "实况动图",
            isLivePhoto: true,
            title: noteData?.title || document.title || "小红书实况动图",
            author: noteData?.author || ""
          });
        }
      }
      video.querySelectorAll("source").forEach((source, sIdx) => {
        if (source.src && isMediaUrl(source.src)) {
          const key = `video:live:src:${vIdx}:${sIdx}:${pathFromUrl(source.src)}`;
          if (!map.has(key) && ![...map.values()].some((m) => m.url === source.src)) {
            map.set(key, {
              url: source.src,
              previewUrl: "",
              candidates: [source.src],
              type: "video",
              width: video.videoWidth || 0,
              height: video.videoHeight || 0,
              quality: "实况动图",
              isLivePhoto: true,
              title: noteData?.title || document.title || "小红书实况动图",
              author: noteData?.author || ""
            });
          }
        }
      });
    });

    if (noteData?.media?.length) {
      return [...map.values()].filter((item) => item.url.length < 3000);
    }

    root.querySelectorAll("img").forEach((img) => {
      const rect = img.getBoundingClientRect();
      if (rect.width < 80 && rect.height < 80 && !img.naturalWidth) return;
      addResource(map, img.currentSrc || img.src, "image", img);
      const srcset = img.getAttribute("srcset") || img.getAttribute("data-srcset") || "";
      srcset.split(",").forEach((item) => addResource(map, item.trim().split(/\s+/)[0], "image", img));
      ["data-src", "data-original", "data-url"].forEach((key) => addResource(map, img.getAttribute(key), "image", img));
    });
    root.querySelectorAll("video").forEach((video) => {
      addResource(map, video.currentSrc || video.src, "video", video);
      video.querySelectorAll("source").forEach((source) => addResource(map, source.src, "video", video));
    });
    return [...map.values()].filter((item) => item.url.length < 3000);
  }

  createQuickButton();

  function collectCommentImages(mainItems) {
    const mainKeys = new Set((mainItems || []).map((it) => mediaKey(it.url, "image")));
    const selectors = [
      ".comments-container",
      ".comment-item",
      ".comments-el",
      "[class*='comment-picture']",
      "[class*='commentPicture']",
      "[class*='comment-img']",
      "[class*='commentImg']"
    ];
    const seen = new Map();
    const roots = [];
    for (const sel of selectors) {
      document.querySelectorAll(sel).forEach((el) => {
        if (!roots.some((r) => r.contains(el))) roots.push(el);
      });
    }
    const isAvatarLike = (img, src) => {
      const cls = `${img.className || ""} ${img.parentElement?.className || ""}`.toLowerCase();
      if (/avatar|head|emoji|icon|badge|sticker-icon/.test(cls)) return true;
      if (/avatar|emoji|fe-platform/i.test(src)) return true;
      const rect = img.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0 && rect.width <= 54 && rect.height <= 54) return true;
      return false;
    };
    for (const root of roots) {
      root.querySelectorAll("img").forEach((img) => {
        const src = img.currentSrc || img.src || img.getAttribute("data-src") || "";
        if (!src || !isMediaUrl(src) || isAvatarLike(img, src)) return;
        const candidates = cleanImageCandidate(src).map((u) => u.replace(/^http:\/\//i, "https://"));
        const primary = candidates[0];
        if (!primary) return;
        const key = mediaKey(primary, "image");
        if (mainKeys.has(key) || seen.has(key)) return;
        seen.set(key, {
          url: primary,
          previewUrl: src.replace(/^http:\/\//i, "https://"),
          candidates,
          type: "image",
          width: img.naturalWidth || 0,
          height: img.naturalHeight || 0,
          quality: "评论区图片",
          isCommentImage: true,
          title: noteData?.title || document.title || "小红书评论图",
          author: noteData?.author || ""
        });
      });
    }
    return [...seen.values()];
  }

  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (message?.type === "BOBO_COLLECT") {
      window.dispatchEvent(new CustomEvent("BOBO_REQUEST_NOTE_DATA"));
      const items = collect();
      const commentImages = collectCommentImages(items);
      reportLog("info", `响应采集请求，返回 ${items.length} 个主资源、${commentImages.length} 张评论图`, { noteId: noteData?.noteId });
      sendResponse({ resources: items, commentImages, note: noteData });
    }
    if (message?.type === "BOBO_GET_NOTE_DATA") {
      sendResponse({ note: noteData });
    }
    return true;
  });

  let timer;
  new MutationObserver(() => {
    clearTimeout(timer);
    timer = setTimeout(() => chrome.storage.local.set({ lastScan: Date.now() }), 250);
  }).observe(document.documentElement, { childList: true, subtree: true });
})();
