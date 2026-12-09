(function () {
  const MEDIA_HOST_RE = /(xhscdn\.com|xhscdn\.net|rednotecdn\.com)/i;
  const MEDIA_EXT_RE = /\.(jpe?g|png|webp|gif|heic|heif|mp4|mov|m3u8)(?:\?|$)/i;
  const IMAGE_ORIGINS = [
    "https://sns-img-qc.xhscdn.com",
    "https://sns-img-bd.xhscdn.com",
    "https://sns-img-hw.xhscdn.com",
    "https://sns-na-i4.xhscdn.com",
    "https://sns-na-i6.xhscdn.com",
    "https://sns-na-i8.xhscdn.com",
    "https://sns-na-i11.xhscdn.com",
    "https://sns-na-i10.xhscdn.com"
  ];
  const VIDEO_ORIGINS = [
    "https://sns-video-ak.xhscdn.com", "https://sns-video-al.xhscdn.com",
    "https://sns-video-audit.xhscdn.com", "https://sns-video-bd.xhscdn.com",
    "https://sns-video-hw.xhscdn.com", "https://sns-video-qc.xhscdn.com",
    "https://sns-video-qn.xhscdn.com"
  ];

  function noteIdFromPath(pathname) {
    const patterns = ["/explore/", "/discovery/item/"];
    for (const prefix of patterns) {
      if (pathname.startsWith(prefix)) return pathname.slice(prefix.length).split("/")[0];
    }
    if (pathname.startsWith("/user/profile/")) return pathname.split("/")[4] || "";
    return "";
  }

  function looksLikeMedia(value) {
    return typeof value === "string" && /^https?:\/\//i.test(value) &&
      (MEDIA_HOST_RE.test(value) || MEDIA_EXT_RE.test(value));
  }

  function add(out, url, type) {
    if (!looksLikeMedia(url)) return;
    const normalized = url.replace(/^http:\/\//i, "https://");
    if (!out.some((item) => item.url === normalized)) out.push({ url: normalized, type });
  }

  function pathFromUrl(value) {
    try {
      return new URL(value).pathname.split("!")[0];
    } catch {
      return String(value || "").split("!")[0];
    }
  }

  function fromOrigins(key, origins) {
    if (!key) return [];
    const path = String(key).startsWith("/") ? String(key) : `/${key}`;
    return origins.map((origin) => `${origin}${path}`);
  }

  function unique(values) {
    return [...new Set(values.filter(Boolean))];
  }

  function normalizeTags(value) {
    const values = Array.isArray(value) ? value : [];
    return unique(values.map((item) => {
      if (typeof item === "string") return item.replace(/^#/, "").trim();
      return String(item?.name || item?.tagName || item?.text || "").replace(/^#/, "").trim();
    }));
  }

  function streamCandidates(stream) {
    if (!Array.isArray(stream)) return [];
    return stream.slice().sort((a, b) => (b?.size || 0) - (a?.size || 0))
      .flatMap((item) => [item?.masterUrl, ...(item?.backupUrls || [])]);
  }

  function dimensions(...objects) {
    const candidates = objects.filter((item) => item && Number(item.width) > 0 && Number(item.height) > 0);
    if (!candidates.length) return {};
    const best = candidates.sort((a, b) => (Number(b.width) * Number(b.height)) - (Number(a.width) * Number(a.height)))[0];
    return { width: Number(best.width), height: Number(best.height) };
  }

  function extractTraceId(val) {
    if (!val) return "";
    const clean = String(val).split("!")[0].split("?")[0];
    const segment = clean.split("/").pop() || "";
    return segment.split(".")[0];
  }

  function ensureWebpParam(url, traceId) {
    if (!url) return traceId ? `https://sns-img-qc.xhscdn.com/${traceId}!nd_dft_wlteh_webp_3` : "";
    const clean = url.replace(/^http:\/\//i, "https://");
    if (clean.includes("!")) return clean;
    return `${clean}!nd_dft_wlteh_webp_3`;
  }

  function extractAllStreamUrls(root) {
    if (!root) return [];
    const urls = [];
    const visited = new Set();
    function walk(node, depth = 0) {
      if (!node || depth > 7 || (typeof node === "object" && visited.has(node))) return;
      if (typeof node === "object") visited.add(node);

      if (typeof node === "string") {
        if (looksLikeMedia(node) && (/\.(mp4|mov|m3u8)/i.test(node) || /video|stream/i.test(node))) {
          urls.push(node);
        }
        return;
      }
      if (Array.isArray(node)) {
        for (const it of node) walk(it, depth + 1);
        return;
      }
      if (typeof node === "object") {
        if (typeof node.masterUrl === "string" && looksLikeMedia(node.masterUrl)) {
          urls.push(node.masterUrl);
          if (Array.isArray(node.backupUrls)) {
            for (const b of node.backupUrls) {
              if (typeof b === "string" && looksLikeMedia(b)) urls.push(b);
            }
          }
        }
        for (const [k, v] of Object.entries(node)) {
          if (/video|stream|live|media|play/i.test(k) && typeof v === "string" && looksLikeMedia(v)) {
            urls.push(v);
          } else {
            walk(v, depth + 1);
          }
        }
      }
    }
    walk(root);
    return unique(urls).filter(looksLikeMedia);
  }

  function getLiveStreamUrls(image, note) {
    // 1. 递归深度扫描 image 内部的所有视频流（兼容各版本 livePhoto, stream, media 等结构）
    const imageStreams = extractAllStreamUrls(image);
    if (imageStreams.length) return imageStreams;

    // 2. 如果 image 内没有直接挂载，扫描 note 级别的相关实况或视频对象
    if (note) {
      const noteLiveObjs = [note.livePhoto, note.livePhotos, note.livePhotoList, note.videos].filter(Boolean);
      for (const obj of noteLiveObjs) {
        const found = extractAllStreamUrls(obj);
        if (found.length) return found;
      }
    }
    return [];
  }

  function isImageLivePhoto(image) {
    if (!image || typeof image !== "object") return false;
    if (image.livePhoto || image.isLivePhoto || image.isLive) return true;
    for (const key of Object.keys(image)) {
      if (/live/i.test(key) && image[key]) return true;
    }
    return false;
  }

  function collectImage(out, image, note, extra = {}) {
    if (!image || typeof image !== "object") return;
    const fileId = image.fileId || pathFromUrl(image.urlDefault);
    const traceId = extractTraceId(fileId || image.urlDefault);

    // 官方展示图集合（统一升级为 https）
    const officialWebUrls = unique([
      image.urlDefault,
      image.urlPre,
      image.url,
      ...(image.infoList || []).flatMap((item) => [item?.url])
    ]).filter(looksLikeMedia).map((u) => u.replace(/^http:\/\//i, "https://"));

    // 真实大原图候选：现代小红书原图不带参数和扩展名直接存放在 sns-img-qc 等域名（800KB~1.5MB 无损 HEIC/JPG）
    const originalCandidates = traceId ? IMAGE_ORIGINS.map((origin) => `${origin}/${traceId}`) : [];

    // 候选顺序：真实无损原图 > 官方展示图
    const candidates = unique([
      ...originalCandidates,
      ...officialWebUrls
    ]).filter(looksLikeMedia);

    // 预览图必须使用带 !nd_dft_wlteh_webp_3 的 WebP 地址，保证浏览器能瞬间加载且绝不会 403 或无法解码 HEIC
    const rawPreview = officialWebUrls[0] || (traceId ? `https://sns-img-qc.xhscdn.com/${traceId}` : candidates[0]);
    const previewUrl = ensureWebpParam(rawPreview, traceId);
    const size = dimensions(image, ...(image.infoList || []));
    const liveUrls = getLiveStreamUrls(image, note);
    const isLive = isImageLivePhoto(image) || liveUrls.length > 0;

    if (candidates.length) {
      out.push({
        url: candidates[0],
        previewUrl,
        candidates,
        mediaId: `image:${traceId || fileId}`,
        type: "image",
        ...size,
        quality: extra.quality || (isLive ? "实况底图" : "原图候选"),
        isLivePhoto: isLive,
        isVideoCover: !!extra.isVideoCover,
        title: image.title || "",
        author: image.author || ""
      });

      if (isLive && liveUrls.length) {
        out.push({
          url: liveUrls[0],
          previewUrl,
          candidates: liveUrls,
          mediaId: `live:${traceId || fileId}`,
          type: "video",
          width: size.width || 0,
          height: size.height || 0,
          quality: "实况动图",
          isLivePhoto: true
        });
      }
    }
  }

  function collectVideo(out, video) {
    if (!video || typeof video !== "object") return;
    const originKey = video.consumer?.originVideoKey;
    const qualityCandidates = {
      original: fromOrigins(originKey, VIDEO_ORIGINS),
      high: [],
      normal: []
    };
    const candidates = [
      ...qualityCandidates.original,
      video.consumer?.originVideoUrl,
      video.consumer?.url,
      video.url,
      video.originUrl
    ];

    // 小红书笔记视频的可播放地址通常位于 video.media.stream 下，
    // 每个清晰度包含 masterUrl 和 backupUrls。
    const streams = video.media?.stream || {};
    let selectedStream = null;
    for (const quality of ["h265", "h264", "EF5", "EF4"]) {
      const stream = streams[quality];
      if (!Array.isArray(stream)) continue;
      const sorted = stream.slice().sort((a, b) => (b?.size || 0) - (a?.size || 0));
      if (!selectedStream && sorted[0]) selectedStream = { quality, ...sorted[0] };
      const urls = streamCandidates(sorted);
      if (quality === "h265" || quality === "EF5") qualityCandidates.high.push(...urls);
      if (quality === "h264" || quality === "EF4") qualityCandidates.normal.push(...urls);
      candidates.push(...urls);
    }

    const valid = unique(candidates).filter(looksLikeMedia);
    if (valid.length) {
      out.push({
        url: valid[0],
        candidates: valid,
        mediaId: `video:${originKey || pathFromUrl(valid[0])}`,
        type: "video",
        width: Number(selectedStream?.width || video.width || 0),
        height: Number(selectedStream?.height || video.height || 0),
        bytes: Number(selectedStream?.size || video.size || 0),
        duration: Number(selectedStream?.duration || video.duration || 0),
        quality: originKey ? "原始视频优先" : (selectedStream?.quality || "最高可用流"),
        qualityCandidates: {
          original: unique([...qualityCandidates.original, ...qualityCandidates.high, ...qualityCandidates.normal]).filter(looksLikeMedia),
          high: unique(qualityCandidates.high).filter(looksLikeMedia),
          normal: unique(qualityCandidates.normal).filter(looksLikeMedia)
        }
      });
    }
  }

  function emit() {
    const id = noteIdFromPath(location.pathname);
    const state = window.__INITIAL_STATE__;
    const note = state?.note?.noteDetailMap?.[id]?.note;
    if (!note) return;

    const media = [];
    const hasVideoNote = !!note.video;
    (note.imageList || []).forEach((image, idx) => {
      const coverExtra = hasVideoNote && idx === 0 && !isImageLivePhoto(image)
        ? { isVideoCover: true, quality: "视频封面" }
        : {};
      collectImage(media, image, note, coverExtra);
    });
    if (hasVideoNote && !media.some((m) => m.type === "image")) {
      const videoCover = note.video?.image || note.video?.cover || note.cover;
      if (videoCover) {
        const coverObj = typeof videoCover === "string"
          ? { urlDefault: videoCover }
          : {
              ...videoCover,
              fileId: videoCover.fileId || videoCover.firstFrameFileid || videoCover.traceId || "",
              urlDefault: videoCover.urlDefault || videoCover.url || videoCover.urlPre || ""
            };
        collectImage(media, coverObj, note, { isVideoCover: true, quality: "视频封面" });
      }
    }
    collectVideo(media, note.video);

    const rawAvatar = note.user?.avatar || note.user?.images || note.user?.avatarUrl || note.user?.userSimpleInfo?.avatar || "";
    const normalizedAvatar = typeof rawAvatar === "string" && /^https?:\/\//i.test(rawAvatar)
      ? rawAvatar.replace(/^http:\/\//i, "https://")
      : "";
    const avatarClean = normalizedAvatar ? normalizedAvatar.split("!")[0] : "";
    const avatarCandidates = unique([avatarClean, normalizedAvatar]).filter(Boolean);

    const firstImg = note.imageList?.[0];
    const debugInfo = {
      noteKeys: Object.keys(note || {}),
      hasVideo: !!note.video,
      firstImageKeys: firstImg ? Object.keys(firstImg) : [],
      firstImageLiveKeys: firstImg?.livePhoto && typeof firstImg.livePhoto === "object" ? Object.keys(firstImg.livePhoto) : (firstImg?.livePhoto ?? null)
    };

    window.dispatchEvent(new CustomEvent("BOBO_NOTE_DATA", {
      detail: {
        noteId: id,
        title: note.title || note.desc || "小红书笔记",
        description: note.desc || note.description || note.content || "",
        tags: normalizeTags(note.tagList || note.tags || note.hashtagList),
        author: note.user?.nickname || note.user?.nickName || note.user?.userSimpleInfo?.nickname || "",
        avatarUrl: avatarCandidates[0] || "",
        avatarPreviewUrl: normalizedAvatar || avatarCandidates[0] || "",
        avatarCandidates,
        noteUrl: location.href,
        media,
        debugInfo
      }
    }));
  }

  window.addEventListener("BOBO_REQUEST_NOTE_DATA", emit);
  emit();

  // 小红书是 SPA，路由切换后重新读取当前 noteDetailMap。
  const originalPushState = history.pushState;
  const originalReplaceState = history.replaceState;
  const refresh = () => setTimeout(emit, 700);
  history.pushState = function (...args) { const result = originalPushState.apply(this, args); refresh(); return result; };
  history.replaceState = function (...args) { const result = originalReplaceState.apply(this, args); refresh(); return result; };
  window.addEventListener("popstate", refresh);
})();
