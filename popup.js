const IS_ZH = /^zh\b/i.test((typeof chrome !== "undefined" && chrome.i18n?.getUILanguage?.()) || navigator.language || "zh");
const t = (zh, en) => (IS_ZH ? zh : en);
function applyPopupI18n() {
  if (IS_ZH) return;
  document.documentElement.lang = "en";
  document.title = "RedNote (Xiaohongshu) Downloader";
  const setText = (sel, val) => { const el = document.querySelector(sel); if (el) el.textContent = val; };
  const setAttr = (sel, attr, val) => { const el = document.querySelector(sel); if (el) el.setAttribute(attr, val); };
  setText(".brand h1", "RedNote Downloader");
  setText("#status", "Scanning current page…");
  setAttr("#copyDiagnostics", "title", "Copy diagnostic logs");
  setAttr("#copyDiagnostics", "aria-label", "Copy diagnostic logs");
  setAttr("#openSettings", "title", "Settings");
  setAttr("#openSettings", "aria-label", "Settings");
  const selectAllLabel = document.querySelector("#selectAll")?.parentElement;
  if (selectAllLabel && selectAllLabel.lastChild?.nodeType === 3) selectAllLabel.lastChild.textContent = " All";
  setText("#count", "0 items");
  setAttr("#quickFormat", "title", "Image format");
  setAttr("#quickFormat", "aria-label", "Image format");
  setText('#quickFormat option[value="original"]', "Orig");
  setAttr("#refresh", "title", "Refresh");
  setAttr("#refresh", "aria-label", "Refresh");
  setText("#downloadZip", "ZIP");
  setAttr("#downloadZip", "title", "Save post as a single ZIP (note.md + selected media)");
  setText("#downloadSelected", "Download");
  setText('[data-note-action="title"]', "Copy Title");
  setText('[data-note-action="description"]', "Copy Text");
  setText('[data-note-action="tags"]', "Copy Tags");
  setText('[data-note-action="md"]', "Export MD");
  setText('[data-note-action="txt"]', "Export TXT");
  setText('[data-note-action="json"]', "Export JSON");
  setText("#downloadAvatar", "Avatar (JPG)");
  setText("#commentHint", "Unchecked by default");
  setText("#selectAllCommentsText", "Select all comment photos");
  setText("#recommendHeading", "More from BoBo");
  setAttr("#dismissRecommend", "title", "Hide for 7 days");
  setAttr("#dismissRecommend", "aria-label", "Hide recommendations");
  setText("#recXhsTitle", "BoBo XHS Growth Assistant");
  setText("#recXhsDesc", "Auto engagement & lead gen for RedNote");
  setText("#recXhsBadge", "Get ↗");
  setText("#recEasyTitle", "EasyPost Cross-Poster");
  setText("#recEasyDesc", "1-click publish to RedNote, Douyin & more");
  setText("#recEasyBadge", "Try ↗");
  setText(".review-toast-title", "🎉 Saved multiple posts with BoBo!");
  const isEdge = /\bEdg\//.test(navigator.userAgent);
  setText(".review-toast-copy", isEdge ? "Finding it useful? Leave a quick review on Edge Add-ons — thank you!" : "Finding it useful? Leave a quick review on the Chrome Web Store — thank you!");
  setText("#reviewLater", "Later");
  setText("#reviewNow", "Rate now");
}

const $ = (selector) => document.querySelector(selector);
const STORE_URLS = {
  chrome: "https://chromewebstore.google.com/detail/iokmpbpakmcjmmpjeefhhnjmbgcphhbh",
  edge: "https://microsoftedge.microsoft.com/addons/detail/jidbkgheipnafopdgfodcdnpdnampedi"
};
const REVIEW_COOLDOWN_MS = 3 * 24 * 60 * 60 * 1000;
let resources = [];
let commentImages = [];
let currentNote = null;
let settings = {
  downloadFolder: "波波小红书下载",
  filenamePrefix: "xiaohongshu",
  filenameTemplate: "{prefix}_{index}",
  imageFormat: "jpg",
  videoQuality: "original",
  includeLivePhoto: true,
  allowDuplicates: true,
  includeTitle: false,
  includeAuthor: false
};

function sanitizeName(value, fallback = "xiaohongshu") {
  const cleaned = String(value || "").replace(/[\\/:*?"<>|\r\n]+/g, "_").replace(/\s+/g, " ").trim();
  return cleaned ? cleaned.slice(0, 80) : fallback;
}

function imageExt(url) {
  try {
    const cleanPath = new URL(url).pathname.split("!")[0];
    const match = cleanPath.match(/\.(jpe?g|png|webp|gif|heic|heif)$/i);
    if (match) return match[1].toLowerCase();
    return "jpg";
  } catch {
    return String(url || "").split("!")[0].match(/\.(jpe?g|png|webp|gif|heic|heif)(?:\?|$)/i)?.[1]?.toLowerCase() || "jpg";
  }
}

function filename(item, index, forceOriginal = false) {
  let ext = "jpg";
  if (item.type === "video") {
    ext = "mp4";
  } else if (settings.imageFormat === "original" || forceOriginal) {
    ext = imageExt(item.url);
    if (ext === "jpg" && item.isLivePhoto) {
      ext = "heic";
    }
  } else {
    ext = settings.imageFormat;
  }
  const values = {
    prefix: item.isCommentImage ? `${settings.filenamePrefix}_comment` : settings.filenamePrefix,
    type: item.type === "video" ? "video" : "image",
    index: String(index + 1).padStart(2, "0"),
    title: settings.includeTitle ? item.title || "note" : "",
    author: settings.includeAuthor ? item.author || "author" : "",
    ext
  };
  let tag = "";
  if (item.isLivePhoto) tag = item.type === "video" ? "_live" : "_cover";
  else if (item.isVideoCover) tag = "_cover";
  const raw = (settings.filenameTemplate || "{prefix}_{index}").replace(/\{(prefix|type|index|title|author|ext)\}/g, (_, key) => values[key]);
  return `${raw.replace(/[\\/:*?"<>|]/g, "_")}${tag}.${ext}`;
}

function formatBytes(bytes) {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

async function reportLog(level, message, details = null) {
  try {
    const now = new Date();
    const timeStr = `${now.getHours().toString().padStart(2, "0")}:${now.getMinutes().toString().padStart(2, "0")}:${now.getSeconds().toString().padStart(2, "0")}.${now.getMilliseconds().toString().padStart(3, "0")}`;
    const { diagnosticLogs = [] } = await chrome.storage.local.get({ diagnosticLogs: [] });
    diagnosticLogs.push({
      time: timeStr,
      scope: "popup",
      level,
      message,
      ...(details ? { details } : {})
    });
    if (diagnosticLogs.length > 120) diagnosticLogs.splice(0, diagnosticLogs.length - 120);
    await chrome.storage.local.set({ diagnosticLogs });
  } catch {}
}

function metadata(item) {
  const dimensions = item.width && item.height ? `${item.width}×${item.height}` : t("尺寸未知", "Unknown size");
  const bytes = formatBytes(item.bytes);
  const quality = item.quality || "";
  return [dimensions, bytes, quality].filter(Boolean).join(" · ");
}

function createMediaCard(item, index, options = {}) {
  const { isComment = false } = options;
  const card = document.createElement("article");
  card.className = "card";
  const isVideo = item.type === "video";
  const media = isVideo ? document.createElement("video") : document.createElement("img");
  if (isVideo) {
    media.src = item.url;
    media.controls = true;
    if (item.previewUrl) media.poster = item.previewUrl;
    card.append(media);
  } else {
    let primaryUrl = item.previewUrl || item.url || "";
    if (primaryUrl && !primaryUrl.includes("!")) {
      primaryUrl = `${primaryUrl}!nd_dft_wlteh_webp_3`;
    }
    media.referrerPolicy = "no-referrer";
    media.src = primaryUrl;
    media.onerror = () => {
      media.onerror = null;
      media.remove();
      reportLog("warn", "图片预览加载失败", { ext: imageExt(item.url), url: primaryUrl?.slice(0, 120) });
      if (!card.querySelector(".preview-fallback")) {
        const fallback = document.createElement("div");
        fallback.className = "preview-fallback";
        fallback.textContent = `${imageExt(item.url).toUpperCase()} ${t("原图 · 浏览器不支持预览，可直接下载", "Original · Preview unavailable, ready to download")}`;
        card.prepend(fallback);
      }
    };
    card.append(media);
  }
  media.loading = "lazy";
  const meta = document.createElement("div");
  meta.className = "meta";
  let label = isVideo ? t("视频", "Video") : t("图片", "Photo");
  if (isComment) {
    label = t("评论图", "Comment");
  } else if (item.isVideoCover) {
    label = t("视频封面", "Video Cover");
  } else if (item.isLivePhoto) {
    label = isVideo ? t("实况动图 (MP4)", "Live Photo (MP4)") : `${t("实况底图", "Live Cover")} (${imageExt(item.url).toUpperCase()})`;
  }
  const attr = isComment ? `data-comment-index="${index}"` : `data-index="${index}" checked`;
  meta.innerHTML = `<label><input type="checkbox" ${attr}> ${label} ${index + 1}<small>${metadata(item)}</small></label>`;
  card.append(meta);
  return card;
}

function render() {
  const grid = $("#grid");
  $("#count").textContent = t(`${resources.length} 个资源`, `${resources.length} item${resources.length === 1 ? "" : "s"}`);
  const formatSelect = $("#quickFormat");
  if (formatSelect) formatSelect.value = settings.imageFormat || "jpg";
  const avatarBtn = $("#downloadAvatar");
  if (avatarBtn) avatarBtn.hidden = !currentNote?.avatarUrl;

  grid.innerHTML = "";
  if (!resources.length) {
    grid.innerHTML = `<div class="empty">${t("没有发现已加载的图片或视频。<br>请先打开一篇小红书笔记并滚动到媒体加载完成。", "No loaded images or videos found.<br>Open a RedNote / Xiaohongshu post and wait for media to load.")}</div>`;
  } else {
    resources.forEach((item, index) => {
      grid.append(createMediaCard(item, index, { isComment: false }));
    });
  }

  const commentSection = $("#commentSection");
  const commentGrid = $("#commentGrid");
  const commentSummaryText = $("#commentSummaryText");
  const selectAllComments = $("#selectAllComments");
  if (commentSection && commentGrid) {
    commentGrid.innerHTML = "";
    if (selectAllComments) selectAllComments.checked = false;
    if (commentImages.length) {
      commentSection.hidden = false;
      commentSection.open = false;
      if (commentSummaryText) {
        commentSummaryText.innerHTML = IS_ZH
          ? `💬 评论区图片 (<span id="commentCount">${commentImages.length}</span>)`
          : `💬 Comment Photos (<span id="commentCount">${commentImages.length}</span>)`;
      }
      commentImages.forEach((item, index) => {
        commentGrid.append(createMediaCard(item, index, { isComment: true }));
      });
    } else {
      commentSection.hidden = true;
    }
  }
}

function buildNoteMarkdown(savedFiles = []) {
  const payload = {
    title: currentNote?.title || t("小红书笔记", "RedNote Post"),
    author: currentNote?.author || "",
    noteUrl: currentNote?.noteUrl || "",
    tags: currentNote?.tags || [],
    description: currentNote?.description || ""
  };
  const lines = [`# ${payload.title}`, ""];
  if (payload.author) lines.push(`- **${t("作者", "Author")}**: ${payload.author}`);
  if (payload.noteUrl) lines.push(`- **${t("链接", "Source")}**: ${payload.noteUrl}`);
  if (payload.tags.length) lines.push(`- **${t("标签", "Tags")}**: ${payload.tags.map((tag) => `#${tag}`).join(" ")}`);
  lines.push(`- **${t("导出时间", "Exported")}**: ${new Date().toISOString()}`);
  lines.push("");
  if (payload.description) {
    lines.push(payload.description, "");
  }
  if (savedFiles.length) {
    lines.push(`## ${t("媒体文件", "Media Files")}`, "");
    for (const f of savedFiles) {
      if (/\.(mp4|mov)$/i.test(f)) {
        lines.push(`- [${f}](./${f})`);
      } else {
        lines.push(`![${f}](./${f})`);
      }
    }
    lines.push("");
  }
  return lines.join("\n");
}

function noteValue(key) {
  if (!currentNote) return "";
  if (key === "tags") return (currentNote.tags || []).map((tag) => `#${tag}`).join(" ");
  return String(currentNote[key] || "").trim();
}

async function copyNoteValue(key) {
  const value = noteValue(key);
  if (!value) return;
  await navigator.clipboard.writeText(value);
  const button = document.querySelector(`[data-note-action="${key}"]`);
  if (button) { const old = button.textContent; button.textContent = t("已复制", "Copied"); setTimeout(() => { button.textContent = old; }, 1200); }
}

function exportNote(format) {
  if (!currentNote) return;
  const payload = { title: currentNote.title || "", description: currentNote.description || "", tags: currentNote.tags || [], author: currentNote.author || "", noteId: currentNote.noteId || "", noteUrl: currentNote.noteUrl || "", exportedAt: new Date().toISOString() };
  let body = "";
  let mime = "text/plain;charset=utf-8";
  let ext = "txt";
  if (format === "json") {
    body = JSON.stringify(payload, null, 2);
    mime = "application/json;charset=utf-8";
    ext = "json";
  } else if (format === "md") {
    body = buildNoteMarkdown([]);
    mime = "text/markdown;charset=utf-8";
    ext = "md";
  } else {
    body = `标题：${payload.title}\n作者：${payload.author}\n标签：${payload.tags.map((tag) => `#${tag}`).join(" ")}\n\n${payload.description}\n`;
  }
  const blob = new Blob([body], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${sanitizeName(payload.title, "rednote_post")}.${ext}`;
  link.click();
  URL.revokeObjectURL(url);
}

async function downloadAuthorAvatar() {
  if (!currentNote?.avatarUrl) return;
  const btn = $("#downloadAvatar");
  const old = btn?.textContent || "";
  if (btn) { btn.disabled = true; btn.textContent = t("保存中…", "Saving…"); }
  try {
    const fakeItem = {
      type: "image",
      url: currentNote.avatarUrl,
      previewUrl: currentNote.avatarPreviewUrl || currentNote.avatarUrl,
      candidates: currentNote.avatarCandidates || [currentNote.avatarUrl]
    };
    const blob = await convertImageBlob(fakeItem, "jpg");
    const dataUrl = blob ? await blobToDataUrl(blob) : null;
    const authorName = sanitizeName(currentNote.author, "author");
    const outName = `${authorName}_avatar.${blob ? "jpg" : imageExt(currentNote.avatarUrl)}`;
    const response = await chrome.runtime.sendMessage({
      type: "BOBO_DOWNLOAD_BATCH",
      jobs: [{ url: dataUrl || fakeItem.url, candidates: fakeItem.candidates, dataUrl, filename: outName, type: "image" }],
      allowDuplicates: true
    });
    $("#status").textContent = response?.ok
      ? t(`已保存博主头像：${outName}`, `Saved avatar: ${outName}`)
      : t("头像保存失败", "Failed to save avatar");
  } catch (err) {
    $("#status").textContent = t("头像保存失败: ", "Avatar error: ") + err.message;
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = old; }
  }
}

async function maybeShowReviewPrompt() {
  const state = await chrome.runtime.sendMessage({ type: "BOBO_GET_REVIEW_STATE" });
  if (!state || state.reviewPromptCompleted || Number(state.successfulDownloadSessions || 0) < 5) return;
  if (Number(state.reviewPromptRounds || 0) >= 4) return;
  if (Date.now() - Number(state.reviewPromptLastShownAt || 0) < REVIEW_COOLDOWN_MS) return;
  const toast = $("#reviewToast");
  if (!toast) return;
  toast.hidden = false;
  await chrome.runtime.sendMessage({ type: "BOBO_MARK_REVIEW_SHOWN" });
}

async function scan() {
  $("#status").textContent = t("正在扫描当前页面…", "Scanning current page…");
  settings = await chrome.storage.local.get(settings);
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab?.id || !tab.url?.includes("xiaohongshu.com")) {
    $("#status").textContent = t("请先打开小红书页面", "Please open a RedNote / Xiaohongshu page first");
    resources = [];
    commentImages = [];
    currentNote = null;
    await reportLog("warn", "扫描中止：未处于小红书域名页面", { url: tab?.url });
    render();
    return;
  }
  try {
    const response = await chrome.tabs.sendMessage(tab.id, { type: "BOBO_COLLECT" });
    currentNote = response?.note || null;
    resources = (response?.resources || []).filter((item) => settings.includeLivePhoto || !item.isLivePhoto || item.type !== "video");
    commentImages = response?.commentImages || [];
    const summary = `${resources.length} 项主资源, ${commentImages.length} 张评论图`;
    $("#status").textContent = commentImages.length
      ? t(`扫描完成 · ${resources.length} 个资源 + ${commentImages.length} 评论图`, `Ready · ${resources.length} items + ${commentImages.length} comment photos`)
      : t(`扫描完成 · ${resources.length} 个资源`, `Ready · ${resources.length} item${resources.length === 1 ? "" : "s"} found`);
    await reportLog("info", `弹窗完成扫描: ${summary}`, {
      noteId: currentNote?.noteId,
      title: currentNote?.title?.slice(0, 40),
      hasLivePhoto: resources.some((r) => r.isLivePhoto),
      hasAvatar: !!currentNote?.avatarUrl
    });
  } catch (err) {
    $("#status").textContent = t("页面尚未完成加载，请刷新后重试", "Page not ready yet. Please refresh and retry.");
    await reportLog("error", "向页面内容脚本请求资源失败", { error: err.message, url: tab.url });
    resources = [];
    commentImages = [];
  }
  render();
  maybeShowReviewPrompt();
}

document.querySelectorAll("[data-note-action]").forEach((button) => button.addEventListener("click", () => {
  const action = button.dataset.noteAction;
  if (["title", "description", "tags"].includes(action)) copyNoteValue(action);
  else if (action === "avatar") downloadAuthorAvatar();
  else exportNote(action);
}));

function selectedCandidates(item) {
  if (item.type !== "video" || !item.qualityCandidates) return item.candidates || [item.url];
  const preferred = item.qualityCandidates[settings.videoQuality] || [];
  return [...new Set([...preferred, ...(item.candidates || [])])];
}

function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error || new Error("FileReader failed"));
    reader.readAsDataURL(blob);
  });
}

async function convertImageBlob(item, targetFormat = settings.imageFormat) {
  if (item.type !== "image" || !targetFormat || targetFormat === "original") return null;
  let webpUrl = item.previewUrl || item.url || "";
  if (webpUrl && !webpUrl.includes("!") && /xhscdn\.(com|net)/i.test(webpUrl)) {
    webpUrl = `${webpUrl}!nd_dft_wlteh_webp_3`;
  }
  const sources = [...new Set([webpUrl, item.previewUrl, ...(item.candidates || []), item.url].filter(Boolean))];
  for (const src of sources) {
    try {
      const response = await fetch(src);
      if (!response.ok) continue;
      const blob = await response.blob();
      const bitmap = await createImageBitmap(blob);
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      canvas.getContext("2d").drawImage(bitmap, 0, 0);
      const mime = targetFormat === "jpg" ? "image/jpeg" : `image/${targetFormat}`;
      const output = await new Promise((resolve) => canvas.toBlob(resolve, mime, targetFormat === "jpg" ? 0.95 : undefined));
      if (output) return output;
    } catch {}
  }
  return null;
}

async function convertImage(item) {
  const blob = await convertImageBlob(item, settings.imageFormat);
  return blob ? await blobToDataUrl(blob) : null;
}

async function fetchBinaryWithFallback(item) {
  const convertedBlob = await convertImageBlob(item, settings.imageFormat);
  if (convertedBlob) {
    return { bytes: new Uint8Array(await convertedBlob.arrayBuffer()), converted: true };
  }
  const sources = selectedCandidates(item);
  for (const src of sources) {
    try {
      const res = await fetch(src);
      if (!res.ok) continue;
      const buf = await res.arrayBuffer();
      if (buf.byteLength > 0) {
        return { bytes: new Uint8Array(buf), converted: false };
      }
    } catch {}
  }
  return null;
}

function getCheckedItems() {
  const selected = [];
  document.querySelectorAll("[data-index]:checked").forEach((box) => {
    const idx = Number(box.dataset.index);
    if (resources[idx]) selected.push({ item: resources[idx], index: idx });
  });
  document.querySelectorAll("[data-comment-index]:checked").forEach((box) => {
    const idx = Number(box.dataset.commentIndex);
    if (commentImages[idx]) selected.push({ item: commentImages[idx], index: idx });
  });
  return selected;
}

async function downloadSelected() {
  const selected = getCheckedItems();
  if (!selected.length) {
    $("#status").textContent = t("请至少勾选一个资源", "Please select at least one item");
    return;
  }
  const downloadBtn = $("#downloadSelected");
  const oldText = downloadBtn.textContent;
  downloadBtn.disabled = true;
  downloadBtn.textContent = t(`下载中 (${selected.length})…`, `Saving (${selected.length})…`);
  $("#status").textContent = t(`正在准备下载 ${selected.length} 个资源…`, `Preparing ${selected.length} item(s)…`);

  const jobs = [];
  for (const { item, index } of selected) {
    const converted = await convertImage(item);
    const candidates = selectedCandidates(item);
    const outFilename = filename(item, index, !converted);
    jobs.push({
      url: converted || candidates[0],
      candidates,
      dataUrl: converted,
      filename: outFilename,
      type: item.type,
      isLivePhoto: item.isLivePhoto
    });
  }

  await reportLog("info", `触发批量下载任务，共 ${jobs.length} 项`, {
    total: jobs.length,
    filenames: jobs.map((j) => j.filename)
  });

  const response = await chrome.runtime.sendMessage({
    type: "BOBO_DOWNLOAD_BATCH",
    jobs,
    allowDuplicates: settings.allowDuplicates
  });

  if (response?.ok) {
    const downloaded = response.downloaded ?? jobs.length;
    const skipped = response.skipped ?? 0;
    await reportLog("info", `批量下载结果反馈: 成功创建 ${downloaded} 项, 跳过已存在 ${skipped} 项`, { downloaded, skipped });
    if (skipped > 0) {
      $("#status").textContent = t(`下载完成：${downloaded} 个新文件，跳过 ${skipped} 个已下载`, `Done: ${downloaded} saved, ${skipped} skipped`);
    } else {
      $("#status").textContent = t(`已成功加入下载队列（共 ${downloaded} 项）`, `Queued ${downloaded} download(s)`);
    }
  } else {
    await reportLog("error", `批量下载请求失败: ${response?.error || "未知原因"}`);
    $("#status").textContent = t("下载失败: ", "Download failed: ") + (response?.error || t("未知错误", "Unknown error"));
  }
  downloadBtn.disabled = false;
  downloadBtn.textContent = oldText;
}

async function downloadAsZip() {
  const selected = getCheckedItems();
  if (!selected.length) {
    $("#status").textContent = t("请至少勾选一个资源", "Please select at least one item");
    return;
  }
  const zipBtn = $("#downloadZip");
  const dlBtn = $("#downloadSelected");
  const oldText = zipBtn.textContent;
  zipBtn.disabled = true;
  dlBtn.disabled = true;

  try {
    const entries = [];
    const usedNames = new Set();
    const savedNames = [];

    for (let i = 0; i < selected.length; i++) {
      const { item, index } = selected[i];
      $("#status").textContent = t(`正在打包 (${i + 1}/${selected.length})…`, `Packing ZIP (${i + 1}/${selected.length})…`);
      zipBtn.textContent = `${i + 1}/${selected.length}`;
      const fetched = await fetchBinaryWithFallback(item);
      if (!fetched) continue;
      let outName = filename(item, index, !fetched.converted);
      while (usedNames.has(outName)) {
        outName = outName.replace(/(\.[^.]+)$/, `_${i + 1}$1`);
      }
      usedNames.add(outName);
      savedNames.push(outName);
      entries.push({ name: outName, data: fetched.bytes });
    }

    if (!entries.length) {
      $("#status").textContent = t("未能拉取到可打包的媒体文件", "Failed to fetch media for ZIP");
      return;
    }

    const mdContent = buildNoteMarkdown(savedNames);
    entries.unshift({ name: "note.md", data: new TextEncoder().encode(mdContent) });

    const zipBlob = window.BoboMiniZip.buildZip(entries);
    const zipUrl = URL.createObjectURL(zipBlob);
    const baseTitle = sanitizeName(currentNote?.title || settings.filenamePrefix, "rednote_post");
    const folder = String(settings.downloadFolder || "波波小红书下载").replace(/^[/\\]+|[/\\]+$/g, "").replace(/[\\:*?"<>|]/g, "_");
    const zipFilename = `${folder}/${baseTitle}.zip`;

    await chrome.downloads.download({
      url: zipUrl,
      filename: zipFilename,
      conflictAction: "uniquify",
      saveAs: false
    });
    setTimeout(() => URL.revokeObjectURL(zipUrl), 30000);

    await reportLog("info", `单篇 ZIP 打包完成: ${zipFilename}`, { files: entries.length, sizeBytes: zipBlob.size });
    $("#status").textContent = t(`ZIP 打包完成（含 note.md + ${savedNames.length} 个媒体）`, `ZIP saved (note.md + ${savedNames.length} files)`);
  } catch (err) {
    await reportLog("error", `ZIP 打包失败: ${err.message}`);
    $("#status").textContent = t("打包失败: ", "ZIP failed: ") + err.message;
  } finally {
    zipBtn.disabled = false;
    dlBtn.disabled = false;
    zipBtn.textContent = oldText;
  }
}

$("#downloadSelected").addEventListener("click", downloadSelected);
$("#downloadZip")?.addEventListener("click", downloadAsZip);
$("#quickFormat")?.addEventListener("change", async (event) => {
  settings.imageFormat = event.target.value || "jpg";
  await chrome.storage.local.set({ imageFormat: settings.imageFormat });
  $("#status").textContent = t(`已切换保存格式：${settings.imageFormat.toUpperCase()}`, `Image format: ${settings.imageFormat.toUpperCase()}`);
});

async function getDiagnosticData() {
  const allData = await chrome.storage.local.get(null);
  const manifest = chrome.runtime.getManifest();
  const currentSettings = {
    downloadFolder: allData.downloadFolder || "波波小红书下载",
    filenamePrefix: allData.filenamePrefix || "xiaohongshu",
    filenameTemplate: allData.filenameTemplate || "{prefix}_{index}",
    imageFormat: allData.imageFormat || "jpg",
    videoQuality: allData.videoQuality || "original",
    includeLivePhoto: allData.includeLivePhoto !== undefined ? !!allData.includeLivePhoto : true,
    allowDuplicates: allData.allowDuplicates !== undefined ? !!allData.allowDuplicates : true,
    includeTitle: !!allData.includeTitle,
    includeAuthor: !!allData.includeAuthor
  };
  return {
    version: manifest?.version || "未知",
    userAgent: navigator.userAgent,
    settings: currentSettings,
    logs: allData.diagnosticLogs || []
  };
}

function formatDiagnosticReport(diag) {
  const lines = [
    `=== 波波小红书下载助手 诊断日志 ===`,
    `生成时间: ${new Date().toLocaleString("zh-CN")}`,
    `扩展版本: v${diag?.version || "未知"}`,
    `浏览器 UA: ${diag?.userAgent || navigator.userAgent}`,
    `当前设置: ${JSON.stringify(diag?.settings || {}, null, 2)}`,
    ``,
    `--- 诊断事件日志 (${diag?.logs?.length || 0}条) ---`
  ];
  (diag?.logs || []).forEach((item) => {
    const details = item.details ? ` | ${JSON.stringify(item.details)}` : "";
    lines.push(`[${item.time}] [${item.scope.toUpperCase()}] [${item.level.toUpperCase()}] ${item.message}${details}`);
  });
  return lines.join("\n");
}

$("#copyDiagnostics")?.addEventListener("click", async () => {
  try {
    const diag = await getDiagnosticData();
    const text = formatDiagnosticReport(diag);
    await navigator.clipboard.writeText(text);
    const old = $("#status").textContent;
    $("#status").textContent = t("诊断日志已复制，可直接发送！", "Diagnostic logs copied!");
    setTimeout(() => { $("#status").textContent = old; }, 2500);
  } catch (err) {
    $("#status").textContent = t("复制失败: ", "Copy failed: ") + err.message;
  }
});

$("#refresh").addEventListener("click", scan);
$("#openSettings").addEventListener("click", () => chrome.runtime.openOptionsPage());
const recommendCard = $("#recommendCard");
const dismissRecommendBtn = $("#dismissRecommend");
if (recommendCard) {
  const RECOMMEND_DISMISS_KEY = "boboXhsRecommendDismissedUntil";
  const RECOMMEND_DISMISS_MS = 7 * 24 * 60 * 60 * 1000;
  chrome.storage.local.get({ [RECOMMEND_DISMISS_KEY]: 0 }).then((res) => {
    const until = Number(res?.[RECOMMEND_DISMISS_KEY] || 0);
    if (until && Date.now() < until) {
      recommendCard.hidden = true;
    }
  }).catch(() => {});
  dismissRecommendBtn?.addEventListener("click", async () => {
    recommendCard.hidden = true;
    try {
      await chrome.storage.local.set({ [RECOMMEND_DISMISS_KEY]: Date.now() + RECOMMEND_DISMISS_MS });
    } catch {}
  });
}
$("#selectAll").addEventListener("change", (event) => document.querySelectorAll("[data-index]").forEach((box) => { box.checked = event.target.checked; }));
$("#selectAllComments")?.addEventListener("change", (event) => document.querySelectorAll("[data-comment-index]").forEach((box) => { box.checked = event.target.checked; }));
$("#reviewLater").addEventListener("click", () => { $("#reviewToast").hidden = true; });
$("#reviewNow").addEventListener("click", async () => {
  await chrome.runtime.sendMessage({ type: "BOBO_MARK_REVIEW_COMPLETED" });
  $("#reviewToast").hidden = true;
  const isEdge = /\bEdg\//.test(navigator.userAgent);
  chrome.tabs.create({
    url: isEdge
      ? "https://microsoftedge.microsoft.com/addons/detail/alonahcfpcofhhkcodhhgfhiifdenlde"
      : "https://chromewebstore.google.com/detail/hpdomiahmefpopmpgcihooocjolkggpl/reviews"
  });
});
applyPopupI18n();
scan();
