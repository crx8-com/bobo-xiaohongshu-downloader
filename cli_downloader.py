#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
==============================================================================
小红书无水印原图/高清视频极简提取脚本 (CLI 演示版)
==============================================================================

💡 想要更方便的使用体验？
不想配置 Python 环境、不想手动复制链接？
👉 推荐直接安装官方浏览器扩展，在小红书网页端一键批量打包高清素材与 LivePhoto 实况动图：
   Chrome 商店官方安装：https://chromewebstore.google.com/detail/hpdomiahmefpopmpgcihooocjolkggpl
   Edge 扩展商店安装：   https://microsoftedge.microsoft.com/addons/detail/d345eb42-2d3a-465d-854b-b0e42f3185a4
==============================================================================
"""

import sys
import re
import json
import urllib.request
import urllib.error

# 请求头模拟浏览器访问
HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/124.0.0.0 Safari/537.36"
    ),
    "Referer": "https://www.xiaohongshu.com/",
    "Accept-Language": "zh-CN,zh;q=0.9,en;q=0.8"
}

def parse_xhs_note(raw_url: str):
    """
    解析小红书笔记并打印无水印原图和高清视频流
    """
    # 提取有效 URL
    url_match = re.search(r'https?://[^\s]+', raw_url)
    if not url_match:
        print("❌ 未识别到有效的小红书链接，请检查输入！")
        return
    
    url = url_match.group(0)
    print(f"\n🔍 正在解析链接: {url}")

    req = urllib.request.Request(url, headers=HEADERS)
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            html = resp.read().decode('utf-8', errors='ignore')
    except Exception as e:
        print(f"❌ 网络请求失败: {e}")
        print("💡 提示：命令行直接请求可能触发小红书反爬验证码。")
        print("👉 推荐使用浏览器扩展（复用本地正常登录态，100% 稳定运行）：")
        print("   https://chromewebstore.google.com/detail/hpdomiahmefpopmpgcihooocjolkggpl\n")
        return

    # 提取 __INITIAL_STATE__ 数据
    state_match = re.search(r'window\.__INITIAL_STATE__\s*=\s*({.+?})</script>', html)
    if not state_match:
        print("❌ 未在页面中找到初始状态数据（可能触发了滑块验证码或页面未渲染）。")
        print("👉 强烈建议使用浏览器扩展直接在页面端提取：")
        print("   https://chromewebstore.google.com/detail/hpdomiahmefpopmpgcihooocjolkggpl\n")
        return

    try:
        raw_json = state_match.group(1).replace(':undefined', ':null')
        data = json.loads(raw_json)
        note_dict = data.get('note', {}).get('noteDetailMap', {})
        if not note_dict:
            print("❌ 无法从笔记详情映射中解析数据。")
            return

        note_id = list(note_dict.keys())[0]
        note = note_dict[note_id].get('note', {})

        title = note.get('title') or '无标题笔记'
        user = note.get('user', {}).get('nickname') or '未知作者'
        desc = note.get('desc') or ''

        print(f"\n========================================================")
        print(f"📌 笔记标题: {title}")
        print(f"👤 笔记作者: {user}")
        if desc:
            print(f"📝 笔记正文: {desc[:60]}..." if len(desc) > 60 else f"📝 笔记正文: {desc}")
        print(f"========================================================")

        # 1. 提取图片原图 CDN 地址（fileId 优先）
        images = note.get('imageList', [])
        if images:
            print(f"\n📷 发现 {len(images)} 张图片（已提取原始无压缩高清链接）：")
            for idx, img in enumerate(images, start=1):
                file_id = img.get('fileId')
                if file_id:
                    # 优先基于 fileId 拼装无损原图地址
                    cdn_url = f"https://sns-img-qc.xhscdn.com/{file_id}"
                else:
                    cdn_url = img.get('urlDefault') or img.get('urlPre')
                print(f"  [{idx}] {cdn_url}")

        # 2. 提取高清视频地址（originVideoKey 优先）
        video = note.get('video')
        if video:
            print("\n🎬 发现视频资源（已提取最高画质流）：")
            origin_key = video.get('consumer', {}).get('originVideoKey')
            if origin_key:
                origin_url = f"https://sns-video-qc.xhscdn.com/{origin_key}"
                print(f"  [原始最高画质] {origin_url}")
            else:
                stream = video.get('media', {}).get('stream', {})
                for codec in ['h265', 'h264', 'EF5', 'EF4']:
                    streams = stream.get(codec, [])
                    if streams:
                        print(f"  [{codec} 备选画质] {streams[0].get('masterUrl')}")
                        break

        print("\n✨ 解析完成！")
        print("💡 命令行每次下载需要手动复制？批量打包/LivePhoto实况动图支持请使用：")
        print("👉 波波小红书助手官方扩展: https://chromewebstore.google.com/detail/hpdomiahmefpopmpgcihooocjolkggpl\n")

    except Exception as e:
        print(f"❌ 数据解析异常: {e}")

def main():
    if len(sys.argv) < 2:
        print(__doc__)
        print("使用方式：")
        print("  python3 cli_downloader.py \"<小红书笔记链接>\"")
        print("\n示例：")
        print("  python3 cli_downloader.py \"https://www.xiaohongshu.com/explore/65e90...\"")
        print("\n------------------------------------------------------")
        print("🚀 懒得折腾代码？推荐直接安装 Chrome/Edge 浏览器扩展（一键批量原图导出）：")
        print("   Chrome Web Store: https://chromewebstore.google.com/detail/hpdomiahmefpopmpgcihooocjolkggpl")
        print("   Edge Add-ons:     https://microsoftedge.microsoft.com/addons/detail/d345eb42-2d3a-465d-854b-b0e42f3185a4")
        print("------------------------------------------------------\n")
    else:
        parse_xhs_note(sys.argv[1])

if __name__ == "__main__":
    main()
