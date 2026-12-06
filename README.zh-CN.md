# 📕 小红书无水印原图视频批量下载 - 波波助手

<div align="center">

<p>
  <a href="README.md">English</a> | <strong>简体中文</strong>
</p>

[![CRX8 Ecosystem](https://img.shields.io/badge/Powered%20by-CRX8.com-2563eb?style=for-the-badge&logo=googlechrome&logoColor=white)](https://crx8.com)
[![Chrome Web Store](https://img.shields.io/badge/Chrome%20Web%20Store-官方一键安装-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white)](https://chromewebstore.google.com/detail/hpdomiahmefpopmpgcihooocjolkggpl)
[![Microsoft Edge](https://img.shields.io/badge/Edge%20Add--ons-微软商店安装-0078d7?style=for-the-badge&logo=microsoftedge&logoColor=white)](https://microsoftedge.microsoft.com/addons/detail/d345eb42-2d3a-465d-854b-b0e42f3185a4)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg?style=for-the-badge)](https://opensource.org/licenses/MIT)

**[CRX8 (https://crx8.com)](https://crx8.com)** 官方开源项目 • 专为小红书创作者、自媒体运营与电商设计打造的高清素材下载利器。

[🌐 官网与使用教程 (TIHUB)](https://tihub.com/xhs-download) • [🛠 免费工具箱](https://tihub.com/tools) • [🧩 CRX8 插件站](https://crx8.com) • [🚀 Chrome 商店安装 (推荐)](https://chromewebstore.google.com/detail/hpdomiahmefpopmpgcihooocjolkggpl) • [⚡ Edge 商店安装](https://microsoftedge.microsoft.com/addons/detail/d345eb42-2d3a-465d-854b-b0e42f3185a4)

</div>

---

> [!TIP]
> **🚀 针对 2026 最新小红书网页版持续优化维护**：彻底解决老旧扩展大面积失效、右键另存为仅能得到低清 WebP、图片带水印、无法提取实况 LivePhoto 的痛点！无需配置复杂的 Python 环境，在浏览器点击一下即可无损导出。

---

### 💡 快速上手（选择适合您的使用方式）

| 方式 | 适合人群 | 功能亮点 | 操作途径 |
| :--- | :--- | :--- | :--- |
| **🥇 浏览器扩展 (强烈推荐)** | 自媒体创作者 / 运营 / 美工 / 普通用户 | **100% 成功率**、无视风控、支持 LivePhoto 实况还原、原画打包、自动分类 | [👉 点击前往 Chrome 商店一键安装](https://chromewebstore.google.com/detail/hpdomiahmefpopmpgcihooocjolkggpl) |
| **🥈 CLI 命令行脚本** | 程序员 / 自动化脚本爱好者 | 轻量 Python 单文件提取，适合脚本接入与二次开发 | 运行 `python3 cli_downloader.py <链接>` |

---

### 🆚 为什么选择波波小红书助手？（与其他工具对比）

| 功能特性 | 市面老旧扩展 / 几年前未维护插件 | 波波小红书助手 (本扩展) |
| :--- | :--- | :--- |
| **2026 小红书最新网页版兼容** | ❌ 大面积失效、报错无法识别 | ✅ **持续适配最新接口，稳定不中断** |
| **图片画质** | ⚠️ 仅能保存压缩过的 WebP 缩略图 | ✅ **优先读取 `fileId`，直连 CDN 提取未压缩 4K 原始原图** |
| **Live Photo (实况图片)** | ❌ 仅支持静态第一帧，丢失动图 | ✅ **完整还原：静态原图 + MOV 动态视频组件** |
| **视频画质** | ⚠️ 默认普通清晰度（720P/480P） | ✅ **优先提取 `originVideoKey` 原始最高码率，多流智能回退** |
| **批量打包整理** | ❌ 需一张张手动另存为，命名杂乱 | ✅ **一键按笔记标题与作者自动建目录、去重打包保存** |
| **数据安全性** | ⚠️ 部分扩展上传 Token/Cookie 到云端服务器 | ✅ **100% 纯本地运行，不上传任何私密数据，隐私安全** |

---

## 🌟 核心功能一览

- **精准资源识别**：只识别当前正在浏览的笔记图片和视频，绝不误扫推荐流、头像、导航图标等无关资源。
- **无损原图直连**：基于 `fileId` 逆向构造 CDN 高清候选地址，告别模糊截图与 WebP 压缩图。
- **原始视频最高码率**：智能检索 `originVideoKey`，并在原始视频不可用时，按 H.265 > H.264 > EF5 > EF4 顺位无缝降级。
- **独家实况还原**：支持小红书 LivePhoto 原图与视频切片同时提取。
- **智能去重与归档**：同一素材多分辨率自动识别去重，支持按笔记标题、作者命名自动生成本地归档文件夹。
- **文案与标签一键提取**：支持笔记正文文案与 Tags 复制，运营灵感快速收集。
- **纯本地运行**：无需服务器后端，所有解析均在本地浏览器内完成。

---

## 📦 商店发布状态

- **Chrome Web Store**：[已上架 v0.4.1](https://chromewebstore.google.com/detail/hpdomiahmefpopmpgcihooocjolkggpl)
- **Microsoft Edge 外接程序商店**：[已上架 / 审核中](https://microsoftedge.microsoft.com/addons/detail/d345eb42-2d3a-465d-854b-b0e42f3185a4)
- **360 扩展市场**：已提交审核（Manifest V3 规范）

---

## 🛠️ 安装与使用教程

### 方式一：官方商店安装（推荐，自动更新）
1. 访问 [Chrome 应用商店地址](https://chromewebstore.google.com/detail/hpdomiahmefpopmpgcihooocjolkggpl) 或 [Edge 商店地址](https://microsoftedge.microsoft.com/addons/detail/d345eb42-2d3a-465d-854b-b0e42f3185a4)。
2. 点击 **“添加到 Chrome”** 或 **“获取”** 即可完成安装。

### 方式二：开发者模式加载源码
1. 打开 Chrome 输入：`chrome://extensions/`
2. 开启右上角 **“开发者模式”**
3. 点击 **“加载已解压的扩展程序”**，选择本项目文件夹
4. 打开任意小红书笔记页面，点击浏览器工具栏的图标即可开始提取。

### 方式三：极简 CLI 命令行使用
本项目附带免配置的命令行脚本：
```bash
python3 cli_downloader.py "https://www.xiaohongshu.com/explore/xxxxxxxx"
```

---

## 🔬 技术实现架构

项目采用“当前笔记状态数据优先，DOM 扫描兜底”的双轨策略：

```text
当前笔记 URL
    ↓
提取 noteId
    ↓
读取页面 __INITIAL_STATE__
    ↓
定位 note.noteDetailMap[noteId].note
    ↓
提取 imageList (fileId) / video (originVideoKey)
    ↓
生成最高画质 CDN 候选地址
    ↓
本地浏览器多线程下载 & 打包归档
```

### 图片解析原理
优先读取 `image.fileId`，拼装无损 CDN 源站地址：
```text
https://sns-img-qc.xhscdn.com/{fileId}
```
无 `fileId` 时智能回退至 `urlDefault` 与 `infoList`。

### 视频解析原理
优先提取 `video.consumer.originVideoKey` 获取未压缩原始码流。若不可用，则顺位降级读取：
```text
video.media.stream.h265 -> h264 -> EF5 -> EF4
```

---

## 📁 项目目录结构

```text
波波小红书原图和视频下载/
├── cli_downloader.py   # 开源极简 Python 提取脚本 (CLI 演示版)
├── manifest.json       # Chrome Manifest V3 配置文件
├── content.js          # 扩展隔离环境核心消息处理
├── page-bridge.js      # 页面主世界注入脚本 (提取 __INITIAL_STATE__)
├── background.js       # Service Worker 后台下载服务
├── popup.html / .js    # 弹出层下载面板与交互逻辑
├── options.html / .js  # 高级设置页面 (命名模板/下载路径/格式过滤)
├── icons/               # 扩展多尺寸高清图标 (16/48/128/512)
├── scripts/             # 打包发布与自动化工具集
└── README.zh-CN.md     # 中文核心说明文档
```

---

## ❓ 常见问题 (FAQ)

<details>
<summary><strong>Q1: 为什么小红书网页版右键另存为是 WebP 格式或带有水印？</strong></summary>
小红书前端为了节省带宽开销，默认对 Web 端图片启用了 WebP 高压缩率转换，并在展示层添加了防盗链与视觉水印。波波小红书助手直接穿透到底层 CDN 源站，根据原图唯一哈希标识（fileId）重构真实无损源文件地址，因此能提取到未经缩放的 4K 级别高清原图。
</details>

<details>
<summary><strong>Q2: 为什么几年前第一名的下载插件现在都不能用了？</strong></summary>
小红书在 2025~2026 年间多次重构了 Web 端的反爬策略与页面状态树结构，老旧插件长时间缺乏维护，旧的选择器和接口已完全失效。波波小红书助手由 CRX8 官方团队常态化维护，保持同步迭代。
</details>

<details>
<summary><strong>Q3: 支持导出 LivePhoto 实况动图吗？</strong></summary>
支持！小红书的实况图由一张静态封面图和一个短视频片段组成，本扩展支持将其作为一个完整单元提取，并分别保存为高清大图与视频文件。
</details>

---

## ⚖️ 合规与免责声明

本项目仅供个人学习、研究与合法授权的内容备份使用。请在遵守小红书用户协议及相关知识产权法规的前提下使用，严禁用于任何商业侵权或未经创作者许可的大规模恶意扒取。
