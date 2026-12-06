function reviewStorageDefaults() {
  return { successfulDownloadSessions: 0, reviewPromptCompleted: false, reviewPromptLastShownAt: 0, pendingDownloadSessions: {}, completedDownloadSessions: [] };
}

const MAX_LOGS = 120;
async function addLog(scope, level, message, details = null) {
  try {
    const { diagnosticLogs = [] } = await chrome.storage.local.get({ diagnosticLogs: [] });
    const now = new Date();
    const timeStr = `${now.getHours().toString().padStart(2, "0")}:${now.getMinutes().toString().padStart(2, "0")}:${now.getSeconds().toString().padStart(2, "0")}.${now.getMilliseconds().toString().padStart(3, "0")}`;
    diagnosticLogs.push({
      time: timeStr,
      scope,
      level,
      message,
      ...(details ? { details } : {})
    });
    if (diagnosticLogs.length > MAX_LOGS) {
      diagnosticLogs.splice(0, diagnosticLogs.length - MAX_LOGS);
    }
    await chrome.storage.local.set({ diagnosticLogs });
  } catch (e) {
    console.error("记录日志失败", e);
  }
}

chrome.downloads.onChanged.addListener((delta) => {
  if (!delta.state || !["complete", "interrupted"].includes(delta.state.current)) return;
  if (delta.state.current === "interrupted") {
    addLog("background", "error", `下载任务 #${delta.id} 中断失败`, { error: delta.error?.current || "未知原因" });
  } else if (delta.state.current === "complete") {
    addLog("background", "info", `下载任务 #${delta.id} 完成保存`);
  }
  chrome.storage.local.get(reviewStorageDefaults()).then(async (state) => {
    const pending = { ...(state.pendingDownloadSessions || {}) };
    const sessionId = pending[String(delta.id)];
    if (!sessionId) return;
    delete pending[String(delta.id)];
    if (delta.state.current === "complete" && !(state.completedDownloadSessions || []).includes(sessionId)) {
      state.successfulDownloadSessions = Number(state.successfulDownloadSessions || 0) + 1;
      state.completedDownloadSessions = [...(state.completedDownloadSessions || []), sessionId].slice(-100);
    }
    await chrome.storage.local.set({ pendingDownloadSessions: pending, successfulDownloadSessions: state.successfulDownloadSessions, completedDownloadSessions: state.completedDownloadSessions });
  });
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "BOBO_ADD_LOG") {
    addLog(message.scope || "runtime", message.level || "info", message.message || "", message.details || null);
    sendResponse({ ok: true });
    return true;
  }
  if (message?.type === "BOBO_GET_DIAGNOSTICS") {
    chrome.storage.local.get(null).then((allData) => {
      const manifest = chrome.runtime.getManifest();
      const settings = {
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
      sendResponse({
        version: manifest.version,
        userAgent: navigator.userAgent,
        settings,
        logs: allData.diagnosticLogs || []
      });
    });
    return true;
  }
  if (message?.type === "BOBO_CLEAR_DIAGNOSTICS") {
    chrome.storage.local.set({ diagnosticLogs: [] }).then(() => {
      addLog("background", "info", "诊断日志已清空");
      sendResponse({ ok: true });
    });
    return true;
  }
  if (message?.type === "BOBO_GET_REVIEW_STATE") {
    chrome.storage.local.get(reviewStorageDefaults()).then((state) => sendResponse({
      successfulDownloadSessions: state.successfulDownloadSessions,
      reviewPromptCompleted: state.reviewPromptCompleted,
      reviewPromptLastShownAt: state.reviewPromptLastShownAt,
      reviewPromptRounds: state.reviewPromptRounds,
      reviewPromptIgnored: state.reviewPromptIgnored
    }));
    return true;
  }
  if (message?.type === "BOBO_MARK_REVIEW_SHOWN") {
    chrome.storage.local.get(reviewStorageDefaults()).then((state) => {
      const ignored = Number(state.reviewPromptIgnored || 0) + 1;
      const patch = ignored >= 5
        ? { reviewPromptRounds: Number(state.reviewPromptRounds || 0) + 1, reviewPromptLastShownAt: Date.now(), reviewPromptIgnored: 0 }
        : { reviewPromptIgnored: ignored };
      return chrome.storage.local.set(patch);
    }).then(() => sendResponse({ ok: true }));
    return true;
  }
  if (message?.type === "BOBO_MARK_REVIEW_LATER") {
    chrome.storage.local.get(reviewStorageDefaults()).then((state) =>
      chrome.storage.local.set({
        reviewPromptRounds: Number(state.reviewPromptRounds || 0) + 1,
        reviewPromptLastShownAt: Date.now(),
        reviewPromptIgnored: 0
      })
    ).then(() => sendResponse({ ok: true }));
    return true;
  }
  if (message?.type === "BOBO_MARK_REVIEW_COMPLETED") {
    chrome.storage.local.set({ reviewPromptCompleted: true }).then(() => sendResponse({ ok: true }));
    return true;
  }
  if (!["BOBO_DOWNLOAD", "BOBO_DOWNLOAD_NOTE", "BOBO_DOWNLOAD_BATCH"].includes(message?.type)) return;
  chrome.storage.local.get({ ...reviewStorageDefaults(), downloadFolder: "波波小红书下载", filenamePrefix: "xiaohongshu", allowDuplicates: true, downloadedUrls: [] }).then(async (settings) => {
    const allowDup = message.allowDuplicates !== undefined ? !!message.allowDuplicates : !!settings.allowDuplicates;
    const prefix = String(settings.filenamePrefix || "xiaohongshu").replace(/[\\/:*?"<>|]/g, "_");
    const folder = String(settings.downloadFolder || "波波小红书下载").replace(/^[/\\]+|[/\\]+$/g, "").replace(/[\\:*?"<>|]/g, "_");
    let jobs = [];
    if (message.type === "BOBO_DOWNLOAD_BATCH") {
      jobs = message.jobs || [];
    } else if (message.type === "BOBO_DOWNLOAD_NOTE") {
      jobs = (message.resources || []).map((item, index) => {
        const ext = item.type === "video" ? "mp4" : (String(item.url || "").split("!")[0].match(/\.(jpe?g|png|webp|gif|heic|heif)(?:\?|$)/i)?.[1]?.toLowerCase() || "jpg");
        const liveTag = item.isLivePhoto ? (item.type === "video" ? "_live" : "_cover") : "";
        return { ...item, filename: `${prefix}_${String(index + 1).padStart(2, "0")}${liveTag}.${ext}` };
      });
    } else {
      jobs = [message];
    }
    const sessionId = `download-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    addLog("background", "info", `开始执行下载任务，共 ${jobs.length} 项`, { folder, prefix, allowDuplicates: allowDup });

    let downloaded = 0;
    let skipped = 0;

    for (const job of jobs) {
      const identityUrl = job.candidates?.[0] || job.url;
      if (!identityUrl) {
        addLog("background", "warn", "资源下载已跳过：无效的 URL 地址");
        skipped++;
        continue;
      }
      if (!allowDup && settings.downloadedUrls.includes(identityUrl)) {
        addLog("background", "info", `跳过已下载资源: ${job.filename || identityUrl}`);
        skipped++;
        continue;
      }
      const filename = String(job.filename || `${prefix}_resource`).replace(/^xiaohongshu(?=_|\.)/, prefix).replace(/[\\/:*?"<>|]/g, "_");
      try {
        const downloadId = await chrome.downloads.download({ url: job.dataUrl || job.url || identityUrl, filename: `${folder}/${filename}`, conflictAction: "uniquify", saveAs: false });
        settings.pendingDownloadSessions[String(downloadId)] = sessionId;
        settings.downloadedUrls = [...new Set([...settings.downloadedUrls, identityUrl])].slice(-500);
        downloaded++;
        addLog("background", "info", `创建下载 #${downloadId}: ${filename}`, { isDataUrl: !!job.dataUrl, url: job.url?.slice(0, 100) });
      } catch (err) {
        addLog("background", "error", `创建下载失败: ${filename}`, { error: err.message, url: job.url });
      }
      if (jobs.length > 1) {
        await new Promise((r) => setTimeout(r, 120));
      }
    }

    await chrome.storage.local.set({ downloadedUrls: settings.downloadedUrls, pendingDownloadSessions: settings.pendingDownloadSessions });
    return { ok: true, count: jobs.length, downloaded, skipped };
  }).then((result) => {
    sendResponse(result);
  }).catch((error) => {
    addLog("background", "error", `下载流程异常: ${error.message}`);
    sendResponse({ ok: false, error: error.message });
  });
  return true;
});
