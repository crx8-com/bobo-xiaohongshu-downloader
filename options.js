const IS_ZH = /^zh\b/i.test((typeof chrome !== "undefined" && chrome.i18n?.getUILanguage?.()) || navigator.language || "zh");
const t = (zh, en) => (IS_ZH ? zh : en);
function applyOptionsI18n() {
  if (IS_ZH) return;
  document.documentElement.lang = "en";
  document.title = "RedNote (Xiaohongshu) Downloader · Settings";
  const setText = (sel, val) => { const el = document.querySelector(sel); if (el) el.textContent = val; };
  setText("header h1", "RedNote (Xiaohongshu) Downloader");
  setText("header p", "Configure download folder, naming templates, and media quality");
  const cards = document.querySelectorAll("section.card");
  if (cards[0]) {
    const h2 = cards[0].querySelector("h2"); if (h2) h2.textContent = "Download Settings";
    const spans = cards[0].querySelectorAll("label.field > span");
    const smalls = cards[0].querySelectorAll("label.field > small");
    const spanEn = ["Download Subfolder", "Filename Prefix", "Filename Template", "Image Format", "Video Quality"];
    const smallEn = [
      "Relative to browser default Downloads folder, e.g. RedNote_Downloads",
      "Example output filename: xiaohongshu_01.jpg",
      "Variables: {prefix}, {type}, {index}, {title}, {author}, {ext}"
    ];
    spans.forEach((el, i) => { if (spanEn[i]) el.textContent = spanEn[i]; });
    smalls.forEach((el, i) => { if (smallEn[i]) el.textContent = smallEn[i]; });
    setText('#imageFormat option[value="original"]', "Keep Original");
    setText('#videoQuality option[value="original"]', "Original Stream (Best)");
    setText('#videoQuality option[value="high"]', "High Quality");
    setText('#videoQuality option[value="normal"]', "Standard Quality");
  }
  if (cards[1]) {
    const h2 = cards[1].querySelector("h2"); if (h2) h2.textContent = "Behavior";
    const sw = cards[1].querySelectorAll(".switch-field span");
    const swEn = [
      "Download Live Photo motion video (MOV/MP4)",
      "Allow downloading duplicate files",
      "Include note title in filename",
      "Include author name in filename"
    ];
    sw.forEach((el, i) => { if (swEn[i]) el.textContent = swEn[i]; });
  }
  if (cards[2]) {
    const h2 = cards[2].querySelector("h2"); if (h2) h2.textContent = "Floating Quick Button";
    const sw = cards[2].querySelector(".switch-field span");
    if (sw) sw.textContent = "Show floating 'Download' button on RedNote / Xiaohongshu posts";
    const posLabel = cards[2].querySelector("label.field > span");
    if (posLabel) posLabel.textContent = "Button Position";
    setText('#quickButtonPosition option[value="top-right"]', "Top-right (Default, 88px from top)");
    setText('#quickButtonPosition option[value="bottom-right"]', "Bottom-right (36px from bottom)");
  }
  if (cards[3]) {
    const h2 = cards[3].querySelector("h2"); if (h2) h2.textContent = "Download Policy";
    const ps = cards[3].querySelectorAll("p");
    if (ps[0]) ps[0].textContent = "Photos use original CDN links; videos prioritize original streams with automatic fallback.";
    if (ps[1]) ps[1].textContent = "100% local processing. No data or media is ever uploaded to any server.";
  }
  const matrixCard = document.querySelector("section.matrix-card");
  if (matrixCard) {
    setText(".matrix-tag", "BoBo Creator Suite");
    setText(".matrix-title-row h2", "BoBo XHS Growth Assistant");
    setText(".matrix-title-row .badge", "Automation");
    setText(".matrix-detail p", "Auto engagement, commenting, and lead generation for Xiaohongshu creators.");
    const links = matrixCard.querySelectorAll(".matrix-links a");
    if (links[0]) links[0].textContent = "🛠 Free Creator Tools (tihub.com)";
    if (links[1]) links[1].textContent = "📖 Guides & FAQ";
    if (links[2]) links[2].textContent = "✨ All BoBo Extensions ↗";
  }
  setText("#reset", "Reset Defaults");
  setText("#save", "Save Settings");
}

const defaults = {
  downloadFolder: "波波小红书下载",
  filenamePrefix: "xiaohongshu",
  filenameTemplate: "{prefix}_{index}",
  imageFormat: "original",
  videoQuality: "original",
  includeLivePhoto: true,
  allowDuplicates: true,
  includeTitle: false,
  includeAuthor: false,
  showQuickButton: true,
  quickButtonPosition: "top-right"
};

const STORE_URLS = {
  chrome: "https://chromewebstore.google.com/detail/iokmpbpakmcjmmpjeefhhnjmbgcphhbh",
  edge: "https://microsoftedge.microsoft.com/addons/detail/jidbkgheipnafopdgfodcdnpdnampedi"
};

const folderInput = document.querySelector("#downloadFolder");
const prefixInput = document.querySelector("#filenamePrefix");
const templateInput = document.querySelector("#filenameTemplate");
const imageFormatInput = document.querySelector("#imageFormat");
const videoQualityInput = document.querySelector("#videoQuality");
const includeLivePhotoInput = document.querySelector("#includeLivePhoto");
const allowDuplicatesInput = document.querySelector("#allowDuplicates");
const includeTitleInput = document.querySelector("#includeTitle");
const includeAuthorInput = document.querySelector("#includeAuthor");
const showQuickButtonInput = document.querySelector("#showQuickButton");
const quickButtonPositionInput = document.querySelector("#quickButtonPosition");
const status = document.querySelector("#status");

function showStatus(message) {
  status.textContent = message;
  setTimeout(() => { status.textContent = ""; }, 1800);
}

async function load() {
  const settings = await chrome.storage.local.get(defaults);
  folderInput.value = settings.downloadFolder;
  prefixInput.value = settings.filenamePrefix;
  templateInput.value = settings.filenameTemplate;
  imageFormatInput.value = settings.imageFormat;
  videoQualityInput.value = settings.videoQuality;
  includeLivePhotoInput.checked = settings.includeLivePhoto;
  allowDuplicatesInput.checked = settings.allowDuplicates;
  includeTitleInput.checked = settings.includeTitle;
  includeAuthorInput.checked = settings.includeAuthor;
  showQuickButtonInput.checked = settings.showQuickButton !== undefined ? settings.showQuickButton : defaults.showQuickButton;
  quickButtonPositionInput.value = settings.quickButtonPosition || defaults.quickButtonPosition;
}

document.querySelector("#save").addEventListener("click", async () => {
  const downloadFolder = folderInput.value.trim().replace(/[\\:*?"<>|]/g, "") || defaults.downloadFolder;
  const filenamePrefix = prefixInput.value.trim().replace(/[\\/:*?"<>|]/g, "") || defaults.filenamePrefix;
  const filenameTemplate = templateInput.value.trim().replace(/[\\/:*?"<>|]/g, "") || defaults.filenameTemplate;
  await chrome.storage.local.set({
    downloadFolder, filenamePrefix, filenameTemplate,
    imageFormat: imageFormatInput.value,
    videoQuality: videoQualityInput.value,
    includeLivePhoto: includeLivePhotoInput.checked,
    allowDuplicates: allowDuplicatesInput.checked,
    includeTitle: includeTitleInput.checked,
    includeAuthor: includeAuthorInput.checked,
    showQuickButton: showQuickButtonInput.checked,
    quickButtonPosition: quickButtonPositionInput.value
  });
  folderInput.value = downloadFolder;
  prefixInput.value = filenamePrefix;
  templateInput.value = filenameTemplate;
  showStatus(t("设置已保存", "Settings saved"));
});

document.querySelector("#reset").addEventListener("click", async () => {
  await chrome.storage.local.set(defaults);
  applyOptionsI18n();
  load();
  showStatus(t("已恢复默认设置", "Defaults restored"));
});

const storeBtn = document.querySelector("#openStoreBtn");
if (storeBtn) {
  const isEdge = /\bEdg\//.test(navigator.userAgent);
  storeBtn.textContent = isEdge ? t("Edge 商店获取 ↗", "Get on Edge ↗") : t("Chrome 商店获取 ↗", "Get on Chrome ↗");
  storeBtn.addEventListener("click", () => {
    chrome.tabs.create({ url: isEdge ? STORE_URLS.edge : STORE_URLS.chrome });
  });
}

applyOptionsI18n();
load();
