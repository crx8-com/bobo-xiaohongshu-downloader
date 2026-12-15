/**
 * 波波全部工具：设置页底部的矩阵工具列表与官网入口。
 *
 * 各扩展共用同一份文件，只通过 data 属性区分：
 *   <div id="boboTools" data-self="xhs" data-utm="ext-xhs"></div>
 *   data-self  当前扩展在列表中的 key，渲染时排除自己
 *   data-utm   追加到所有链接上的 utm_source，用于在 Web Analytics 区分来源扩展
 *   data-lang  可选，设为 "zh" 时仅在浏览器语言为中文时显示（多语言扩展用，列表本身是中文）
 *
 * 列表优先读取 https://ks.tihub.com/api/client/config 下发的 tools（改文案/加产品无需发版），
 * 请求失败或超时则使用下方 FALLBACK_TOOLS。为防服务端被篡改，只接受 https://*.tihub.com 的链接与图标。
 */
(function () {
  const CONFIG_URL = 'https://ks.tihub.com/api/client/config';
  const HOME_URL = 'https://tihub.com/';
  const TIMEOUT_MS = 5000;

  const FALLBACK_TOOLS = [
    { key: 'xhs', name: '小红书获客助手', desc: '小红书自动养号、AI 意向评论与精准获客。', category: '社媒获客', icon: 'https://tihub.com/icons/xhs128.png', url: 'https://tihub.com/xhs', free: false },
    { key: 'ks', name: '波波快手内容互动助手', desc: '快手推荐流挂机、AI 神评与拟人防风控。', category: '社媒获客', icon: 'https://tihub.com/icons/icon48.png', url: 'https://tihub.com/ks', free: false },
    { key: 'dy', name: '波波抖音内容运营助手', desc: '抖音关键词截流、AI 评论与意向客户沉淀。', category: '社媒获客', icon: 'https://tihub.com/icons/dy128.png', url: 'https://tihub.com/dy', free: false },
    { key: 'easypost', name: '快推 EasyPost', desc: '一次编辑，同步填入 10 大自媒体平台。', category: '内容分发', icon: 'https://tihub.com/icons/ep128.png', url: 'https://tihub.com/easypost', free: false },
    { key: 'kzl', name: '客多多获客智能体', desc: '桌面端 AI 获客智能体，多账号 24h 挖掘线索。', category: '桌面智能体', icon: 'https://kdd.tihub.com/assets/logo-mark-256.png', url: 'https://kdd.tihub.com', free: false },
    { key: 'boss', name: '波波找工作助手', desc: 'Boss 直聘岗位筛选、自动打招呼与投递。', category: '求职招聘', icon: 'https://tihub.com/icons/boss128.png', url: 'https://tihub.com/boss', free: false },
    { key: 'hr', name: 'HR招聘助手', desc: 'BOSS 直聘 AI 简历筛选与沟通 Copilot。', category: '求职招聘', icon: 'https://tihub.com/icons/hr128.png', url: 'https://tihub.com/hr', free: false },
    { key: 'speed', name: '波波倍速', desc: '网页视频 0.1× 到 16× 倍速与快捷键。', category: '免费工具', icon: 'https://tihub.com/icons/speed128.png', url: 'https://tihub.com/speed', free: true },
    { key: 'xhsdownload', name: '波波小红书下载助手', desc: '小红书原图、视频与 LivePhoto 本地保存。', category: '免费工具', icon: 'https://tihub.com/icons/xhsdownload128.png', url: 'https://tihub.com/xhs-download', free: true },
  ];

  function isTihubUrl(u) {
    try {
      const { protocol, hostname } = new URL(u);
      return protocol === 'https:' && (hostname === 'tihub.com' || hostname.endsWith('.tihub.com'));
    } catch (_) {
      return false;
    }
  }

  function withUtm(u, utm) {
    if (!utm) return u;
    const url = new URL(u);
    url.searchParams.set('utm_source', utm);
    url.searchParams.set('utm_medium', 'extension');
    return url.toString();
  }

  function sanitize(list) {
    if (!Array.isArray(list)) return null;
    const out = list
      .filter((t) => t && typeof t.key === 'string' && typeof t.name === 'string' && isTihubUrl(t.url))
      .map((t) => ({
        key: t.key,
        name: String(t.name).slice(0, 30),
        desc: String(t.desc || '').slice(0, 60),
        category: String(t.category || '').slice(0, 10),
        icon: isTihubUrl(t.icon) ? t.icon : '',
        url: t.url,
        free: Boolean(t.free),
      }));
    return out.length ? out : null;
  }

  async function fetchRemote(product) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(`${CONFIG_URL}?product=${encodeURIComponent(product || '')}`, { signal: ctrl.signal });
      if (!res.ok) return null;
      const data = await res.json();
      return {
        tools: sanitize(data && data.tools),
        homeUrl: data && data.links && isTihubUrl(data.links.homeUrl) ? data.links.homeUrl : null,
      };
    } catch (_) {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }

  function render(root, tools, homeUrl, self, utm) {
    root.textContent = '';
    const head = el('div', 'bobo-tools-head');
    head.appendChild(el('h2', 'bobo-tools-title', '🧰 波波全部工具'));
    const home = el('a', 'bobo-tools-home', '访问官网 tihub.com ↗');
    home.href = withUtm(homeUrl, utm);
    home.target = '_blank';
    home.rel = 'noopener noreferrer';
    head.appendChild(home);
    root.appendChild(head);
    root.appendChild(el('p', 'bobo-tools-sub', '同一团队出品的效率工具，同样本地运行、按需安装。'));

    const grid = el('div', 'bobo-tools-grid');
    tools
      .filter((t) => t.key !== self)
      .forEach((t) => {
        const a = el('a', 'bobo-tool');
        a.href = withUtm(t.url, utm);
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        a.title = t.desc;
        const img = el('img', 'bobo-tool-icon');
        img.alt = '';
        img.loading = 'lazy';
        if (t.icon) img.src = t.icon;
        img.onerror = () => { img.style.visibility = 'hidden'; };
        a.appendChild(img);
        const body = el('div', 'bobo-tool-body');
        const name = el('div', 'bobo-tool-name', t.name);
        if (t.free) name.appendChild(el('span', 'bobo-tool-free', '免费'));
        body.appendChild(name);
        body.appendChild(el('div', 'bobo-tool-desc', t.desc));
        a.appendChild(body);
        grid.appendChild(a);
      });
    root.appendChild(grid);
  }

  async function init() {
    const root = document.getElementById('boboTools');
    if (!root) return;
    if (root.dataset.lang === 'zh' && !/^zh/i.test(navigator.language || '')) {
      root.hidden = true;
      return;
    }
    const self = root.dataset.self || '';
    const utm = root.dataset.utm || '';
    // 先渲染内置列表，避免空白；远程返回后再替换
    render(root, FALLBACK_TOOLS, HOME_URL, self, utm);
    const remote = await fetchRemote(self);
    if (remote && remote.tools) {
      render(root, remote.tools, remote.homeUrl || HOME_URL, self, utm);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    void init();
  }
})();
