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
  if (selectAllLabel && selectAllLabel.lastChild?.nodeType === 3) selectAllLabel.lastChild.textContent = " Select all";
  setText("#count", "0 items");
  setText("#refresh", "Refresh");
  setText("#downloadSelected", "Download");
  setText('[data-note-action="title"]', "Copy Title");
  setText('[data-note-action="description"]', "Copy Text");
  setText('[data-note-action="tags"]', "Copy Tags");
  setText('[data-note-action="txt"]', "Export TXT");
  setText('[data-note-action="json"]', "Export JSON");
  setText(".recommend-title", "BoBo XHS Growth");
  setText(".recommend-desc", "Auto engagement & lead gen");
  setText(".recommend-badge", "Get ↗");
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
let currentNote = null;
let settings = {
  downloadFolder: "波波小红书下载",
  filenamePrefix: "xiaohongshu",
  filenameTemplate: "{prefix}_{index}",
  imageFormat: "original",
  videoQuality: "original",
  includeLivePhoto: true,
  allowDuplicates: true,
  includeTitle: false,
  includeAuthor: false
};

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
    prefix: settings.filenamePrefix,
    type: item.type === "video" ? "video" : "image",
    index: String(index + 1).padStart(2, "0"),
    title: settings.includeTitle ? item.title || "note" : "",
    author: settings.includeAuthor ? item.author || "author" : "",
    ext
  };
  const liveTag = item.isLivePhoto ? (item.type === "video" ? "_live" : "_cover") : "";
  const raw = (settings.filenameTemplate || "{prefix}_{index}").replace(/\{(prefix|type|index|title|author|ext)\}/g, (_, key) => values[key]);
  return `${raw.replace(/[\\/:*?"<>|]/g, "_")}${liveTag}.${ext}`;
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

function render() {
  const grid = $("#grid");
  $("#count").textContent = t(`${resources.length} 个资源`, `${resources.length} item${resources.length === 1 ? "" : "s"}`);
  grid.innerHTML = "";
  if (!resources.length) {
    grid.innerHTML = `<div class="empty">${t("没有发现已加载的图片或视频。<br>请先打开一篇小红书笔记并滚动到媒体加载完成。", "No loaded images or videos found.<br>Open a RedNote / Xiaohongshu post and wait for media to load.")}</div>`;
    return;
  }
  resources.forEach((item, index) => {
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
      // 官方 WebP 展示图（带 !nd_dft_wlteh_webp_3）浏览器 100% 秒开渲染，彻底避免 403 和 HEIC 解码失败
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
    if (item.isLivePhoto) {
      label = isVideo ? t("实况动图 (MP4)", "Live Photo (MP4)") : `${t("实况底图", "Live Cover")} (${imageExt(item.url).toUpperCase()})`;
    }
    meta.innerHTML = `<label><input type="checkbox" data-index="${index}" checked> ${label} ${index + 1}<small>${metadata(item)}</small></label>`;
    card.append(meta);
    grid.append(card);
  });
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
  const payload = { title: currentNote.title || "", description: currentNote.description || "", tags: currentNote.tags || [], author: currentNote.author || "", noteId: currentNote.noteId || "", exportedAt: new Date().toISOString() };
  const body = format === "json" ? JSON.stringify(payload, null, 2) : `标题：${payload.title}\n作者：${payload.author}\n标签：${payload.tags.map((tag) => `#${tag}`).join(" ")}\n\n${payload.description}\n`;
  const blob = new Blob([body], { type: format === "json" ? "application/json;charset=utf-8" : "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a"); link.href = url; link.download = `${(payload.title || "小红书笔记").replace(/[\\/:*?"<>|]/g, "_")}.${format === "json" ? "json" : "txt"}`; link.click();
  URL.revokeObjectURL(url);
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
    await reportLog("warn", "扫描中止：未处于小红书域名页面", { url: tab?.url });
    render();
    return;
  }
  try {
    const response = await chrome.tabs.sendMessage(tab.id, { type: "BOBO_COLLECT" });
    currentNote = response?.note || null;
    resources = (response?.resources || []).filter((item) => settings.includeLivePhoto || !item.isLivePhoto || item.type !== "video");
    const summary = `${resources.length} 项 (图片: ${resources.filter((r) => r.type === "image").length}, 视频/实况: ${resources.filter((r) => r.type === "video").length})`;
    $("#status").textContent = t(`扫描完成 · ${resources.length} 个资源`, `Ready · ${resources.length} item${resources.length === 1 ? "" : "s"} found`);
    await reportLog("info", `弹窗完成扫描: ${summary}`, {
      noteId: currentNote?.noteId,
      title: currentNote?.title?.slice(0, 40),
      hasLivePhoto: resources.some((r) => r.isLivePhoto)
    });
  } catch (err) {
    $("#status").textContent = t("页面尚未完成加载，请刷新后重试", "Page not ready yet. Please refresh and retry.");
    await reportLog("error", "向页面内容脚本请求资源失败", { error: err.message, url: tab.url });
    resources = [];
  }
  render();
  maybeShowReviewPrompt();
}

document.querySelectorAll("[data-note-action]").forEach((button) => button.addEventListener("click", () => {
  const action = button.dataset.noteAction;
  if (["title", "description", "tags"].includes(action)) copyNoteValue(action);
  else exportNote(action);
}));

function selectedCandidates(item) {
  if (item.type !== "video" || !item.qualityCandidates) return item.candidates || [item.url];
  const preferred = item.qualityCandidates[settings.videoQuality] || [];
  return [...new Set([...preferred, ...(item.candidates || [])])];
}

async function convertImage(item) {
  if (item.type !== "image" || settings.imageFormat === "original") return null;
  // Chrome 无法解码 HEIC/HEIF 原图，转换格式时优先使用带 !nd_dft_wlteh_webp_3 转码的 WebP 流
  let webpUrl = item.previewUrl || item.url || "";
  if (webpUrl && !webpUrl.includes("!")) {
    webpUrl = `${webpUrl}!nd_dft_wlteh_webp_3`;
  }
  const sources = [...new Set([webpUrl, item.previewUrl, ...(item.candidates || []), item.url].filter(Boolean))];
  for (const src of sources) {
    try {
      const response = await fetch(src);
      const blob = await response.blob();
      const bitmap = await createImageBitmap(blob);
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      canvas.getContext("2d").drawImage(bitmap, 0, 0);
      const mime = settings.imageFormat === "jpg" ? "image/jpeg" : `image/${settings.imageFormat}`;
      const output = await new Promise((resolve) => canvas.toBlob(resolve, mime, settings.imageFormat === "jpg" ? 0.95 : undefined));
      if (!output) continue;
      return await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.readAsDataURL(output);
      });
    } catch {
      // 当前候选解码失败时继续尝试下一个候选
    }
  }
  return null;
}

async function downloadSelected() {
  const checkedBoxes = Array.from(document.querySelectorAll("[data-index]:checked"));
  if (!checkedBoxes.length) {
    $("#status").textContent = t("请至少勾选一个资源", "Please select at least one item");
    return;
  }
  const downloadBtn = $("#downloadSelected");
  const oldText = downloadBtn.textContent;
  downloadBtn.disabled = true;
  downloadBtn.textContent = t(`下载中 (${checkedBoxes.length})…`, `Downloading (${checkedBoxes.length})…`);
  $("#status").textContent = t(`正在准备下载 ${checkedBoxes.length} 个资源…`, `Preparing ${checkedBoxes.length} item(s)…`);

  const jobs = [];
  for (const box of checkedBoxes) {
    const index = Number(box.dataset.index);
    const item = resources[index];
    if (!item) continue;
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

$("#downloadSelected").addEventListener("click", downloadSelected);

async function getDiagnosticData() {
  const allData = await chrome.storage.local.get(null);
  const manifest = chrome.runtime.getManifest();
  const currentSettings = {
    downloadFolder: allData.downloadFolder || "波波小红书下载",
    filenamePrefix: allData.filenamePrefix || "xiaohongshu",
    filenameTemplate: allData.filenameTemplate || "{prefix}_{index}",
    imageFormat: allData.imageFormat || "original",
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
const recommendBar = $("#openRecommend");
if (recommendBar) {
  const openStore = () => {
    const isEdge = /\bEdg\//.test(navigator.userAgent);
    chrome.tabs.create({ url: isEdge ? STORE_URLS.edge : STORE_URLS.chrome });
  };
  recommendBar.addEventListener("click", openStore);
  recommendBar.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      openStore();
    }
  });
}
$("#selectAll").addEventListener("change", (event) => document.querySelectorAll("[data-index]").forEach((box) => { box.checked = event.target.checked; }));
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
