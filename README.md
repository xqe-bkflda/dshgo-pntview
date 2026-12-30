# dshgo-pntview

**DSH Go 手机端插件** · 让 AI 直接操控手机上的 PocketNT Windows 11 虚拟机。

一句话就能让 AI 帮你装软件、下文件、开浏览器、写代码、点界面、看桌面。它把 Windows 的屏幕、键盘鼠标、文件系统、命令行全部接进 DSH，AI 看到的就是你看到的那块桌面。

![AI 自己写的 exe 跑在手机里的 Windows 11 上](screenshot.jpg)

*<sub>截图里的 hello-arm64.exe 是 AI 自己写的：自己打开应用、自己点击界面、自己上传到手机里的 Windows 11 上运行。</sub>*

---

## 它能做什么

- **看桌面**：pnt_snap 抓帧，浏览器打开实时 MJPEG 流，局域网设备也能看。
- **操作**：点击、双击、右键、拖拽、滚轮、组合键、逐字输入。AI 按屏幕坐标操作，和手点一样。
- **管机器**：执行 cmd 命令、启动程序、查杀进程、读写文件、手机与 Windows 互传、压缩解压。
- **装软件**：一句话让 AI 帮你装 7-Zip、PaleMoon 浏览器、VLC 播放器；pnt_apk 和 pnt_image 分别后台下载 PocketNT APK 和 Windows 11 镜像。
- **免维护**：双击一次看门狗 pntwatch.exe，它会自动拉起挂掉或卡死的 pntview.exe，并把自己写入开机自启。

---

## 装插件

在 DSH Go 的「插件 → 社区目录 / DSH Go 市场」里搜 `dshgo-pntview` 一键安装，或命令行：

```sh
dsh plugin --profile web add dshgo-pntview
```

也可以一行脚本安装：

```bash
curl -fsSL https://raw.githubusercontent.com/xqe-bkflda/dshgo-pntview/main/install.sh | sh
```

**装完在 DSH Go 的「引擎」页重启一次引擎。**

---

## 准备 PocketNT 和 Windows

PocketNT 本体和 Windows 镜像不在这个仓库里，插件只负责驱动。

### 1. 下载 APK 和镜像

对 AI 说一句「帮我准备 PocketNT 的 APK 和 Windows 镜像」，AI 会先调 pnt_help 拿到准备指引，然后让你四选一：

- 自己下载 APK 和镜像：AI 只把 exe 放进 D:\PocketNT\；
- 自己下载 APK，AI 下载镜像：AI 调 pnt_image 后台下载；
- 自己下载镜像，AI 下载 APK：AI 调 pnt_apk 后台下载；
- 两个都让 AI 下载：pnt_apk、pnt_image 分别启动后台任务。

APK 下载到 /sdcard/Download/DSH-Go/，Windows 11 简体中文镜像下载到 /sdcard/Download/PocketNT/。两个下载互相独立，都可以随时问「下载进度怎么样了」，也可以单独中断并删除未完成的文件。也可以自己去 [PocketNT Releases](https://github.com/everettjf/PocketNT/releases) 下 APK，首次打开 App 按引导导入镜像。

### 2. 部署 pntview

对 AI 说「部署 pntview」，它会把 pntview.exe、pntwatch.exe 复制到 Windows 的 D:\PocketNT\。

首次在 Windows 里双击运行一次 D:\PocketNT\pntwatch.exe 即可：看门狗发现 pntview.exe 没在运行，会立刻自己把它拉起来，并把看门狗自己写入开机自启项。之后每次打开 PocketNT 虚拟机，看门狗随桌面启动，自动拉起 pntview.exe。

### 3. 确认连接

面板或 pnt_status 里看到端口、系统、分辨率就通了。默认监听 127.0.0.1:8590，密钥在 D:\PocketNT\pntview.conf（手机里 /sdcard/PocketNT/pntview.conf）。

---

## 让 AI 帮你装软件和准备环境

连上之后，装软件不用自己动手，直接对 AI 说：

- 「帮我装个 7-Zip」→ 安装内置 7-Zip ARM64
- 「帮我装个浏览器」→ 下载 PaleMoon 64 位
- 「帮我装个播放器」→ 下载 VLC
- 「帮我在 Windows 里下载安装 XX 软件」→ 操作浏览器、命令行完成下载和安装
- 「下载进度怎么样了」→ 查看后台下载进度，也能随时中断并清理
- 「帮我准备 PocketNT 的 APK 和 Windows 镜像」→ AI 先给指引，让你选择自己下哪部分、它下哪部分

---

## 工具清单（28 个）

### 看与操作

| 工具 | 说明 |
|---|---|
| `pnt_status` | 是否监听、屏幕/输出分辨率、帧号、端口、用户、系统、管理员状态 |
| `pnt_snap` | 抓一帧 JPEG 到 /tmp/pntview/snap-*.jpg，可临时指定 maxwidth / quality |
| `pnt_tap` | 点击：左/右/中键、单击/双击、长按、Ctrl/Shift/Alt 组合 |
| `pnt_move` | 移动鼠标指针 |
| `pnt_drag` | 拖拽，可设时长和步数 |
| `pnt_wheel` | 纵向/横向滚轮 |
| `pnt_key` | 按键名或 VK 码，支持组合键与单独按下/抬起 |
| `pnt_text` | Unicode 逐字输入，换行拆成 Enter |
| `pnt_config` | 实时改 fps / quality / maxwidth，写回配置文件 |

### 文件与命令

| 工具 | 说明 |
|---|---|
| `pnt_exec` | cmd.exe /c 执行命令并返回输出、退出码、耗时 |
| `pnt_run` | ShellExecute 启动程序或文件，可选等待结束 |
| `pnt_proc` | 列出进程、按 PID 或进程名结束 |
| `pnt_ls` | 列 Windows 目录 |
| `pnt_read` | 读 Windows 文本文件 |
| `pnt_write` | 写 Windows 文本文件 |
| `pnt_delete` | 删除 Windows 文件或空目录 |
| `pnt_upload` | 手机文件传到 Windows |
| `pnt_download` | Windows 文件导到手机 |
| `pnt_zip` | 用 Windows 自带 tar.exe 压缩/解压/列目录（zip、7z、tar、gz） |

### 部署与维护

| 工具 | 说明 |
|---|---|
| `pnt_apk` | op=start 后台下载最新 PocketNT APK，op=status 查进度，op=cancel 中断并删未完成文件 |
| `pnt_image` | op=start 后台下载对应的 Windows 11 简体中文镜像，op=status 查进度，op=cancel 中断并删未完成文件 |
| `pnt_help` | 返回 PocketNT 环境准备指引（英文）：APK/镜像由用户自己下还是 AI 后台下，以及能帮装的软件 |
| `pnt_deploy` | pntview 复制 pntview/pntwatch；7zip 装内置 7-Zip；browser 下 PaleMoon；vlc 下 VLC；status 看任务 |
| `pnt_jobs` | 查看后台任务（pnt_deploy、pnt_apk、pnt_image）进度、速度、阶段、错误 |
| `pnt_revive` | 检查 pntview 是否存活，端口不响应且心跳停止时提示由 pntwatch 处理 |
| `pnt_log` | 读 D:\PocketNT\pntview.log 尾部 |
| `pnt_lan` | 局域网转发到 0.0.0.0:8591 |
| `pnt_lan_key` | 取局域网转发的一次性密钥 |

---

## 面板与浏览器

- 原生面板显示用户名、端口、系统、管理员状态，可以改端口并保存、刷新、复制链接地址。
- 手机浏览器打开 http://127.0.0.1:<port>/?key=<key>，看实时画面并用鼠标键盘操作。
- 局域网设备用 pnt_lan action=on 得到的地址和一次性密钥访问，密钥每次插件启动重新生成。

---

## 看门狗与自启动

- pntview.exe 每 2 秒写心跳到 D:\PocketNT\pntview.conf.hb（先写临时文件再原子替换）。
- 看门狗启动后立即检查一次，之后每 2 秒检查：pntview 进程没了就启动它；心跳文件修改时间超过 20 秒、持续 8 秒未恢复就结束并重启 pntview。新启动的 pntview 有 12 秒宽限。看门狗用互斥量保证单实例。
- 看门狗把自己（PocketNTWatch）写入当前用户的 HKCU\Software\Microsoft\Windows\CurrentVersion\Run，PocketNT 0.2.5+ 会在桌面起来后执行；同时删掉旧版本留下的 PocketNTView 自启项，自启动只走看门狗。
- 插件不创建桌面快捷方式。

---

## 配置

D:\PocketNT\pntview.conf（手机里 /sdcard/PocketNT/pntview.conf）：

```ini
port=8590
key=<32 位十六进制>
fps=10
quality=60
maxwidth=960
```

- fps（1–60）、quality（1–95）、maxwidth（0 表示原始分辨率）通过 pnt_config 实时生效。
- port、key 需要重启 pntview.exe。
- 密钥首次启动自动生成；除首页外所有 HTTP 接口都要求 X-Pnt-Key 或 ?key=。

---

## 排障

| 症状 | 原因 / 处理 |
|---|---|
| `pnt_status` 连不上 | Windows 里没运行 pntwatch.exe / pntview.exe；或者端口不对。让 AI 执行 pnt_deploy pntview 放好文件，再在 Windows 里双击一次 D:\PocketNT\pntwatch.exe |
| 鉴权失败 401 | pntview.conf 里的密钥和运行中的 pntview 不一致。重启 pntview.exe |
| pntview 被杀后不恢复 | pntwatch.exe 没在跑。重新运行 D:\PocketNT\pntwatch.exe |
| 打开虚拟机后没自动启动 | 首次需要双击运行一次 pntwatch.exe 写入自启项；PocketNT 0.2.5 以下不支持 Run 键 |
| 画面很卡/很糊 | pnt_config 调低 fps / quality / maxwidth |
| 工具列表里没有 `pnt_*` | 插件没加载。重启 DSH Go 引擎 |

---

## 源码结构

```
dshgo-pntview/
├── lib/
│   ├── index.js        # 28 个工具、原生面板、配置读写、任务调度
│   ├── dl_worker.mjs   # pnt_deploy 后台下载与安装
│   ├── vm_worker.mjs   # pnt_apk / pnt_image 后台：解析版本、下载 APK 或镜像
│   └── lan.js          # 局域网代理、一次性密钥、观看页
├── assets/
│   ├── pntview.cpp     # Windows 侧抓屏 + HTTP 服务
│   ├── pntwatch.cpp    # 看门狗
│   ├── jpeg_encoder.h  # baseline JPEG 编码器
│   ├── pntview.exe     # 预编译 ARM64 Windows GUI
│   ├── pntwatch.exe    # 预编译 ARM64 Windows GUI
│   └── 7zip/7z2606-arm64.exe
├── install.sh          # 一行安装
├── BUILD.md            # 用 Zig 交叉编译
├── package.json
└── cordis.patch.yml
```

架构：

```
[AI / DSH Go]
      │  pnt_* 工具（lib/index.js）
      ▼
[127.0.0.1:<port>]  ◄──HTTP──►  [pntview.exe（ARM64 Windows GUI）]
      │                            ├─ GetDC(NULL)+BitBlt 抓屏
      │                            ├─ 自带 baseline JPEG 编码
      │                            └─ /stream /snap.jpg /input /exec /fs /proc
      ▼
[lib/lan.js]（可选局域网转发）
      ▲
[pntwatch.exe] ── 看心跳 mtime，卡死或消失时重启 pntview
```

---

## 已知限制

- 需要 PocketNT 已装好 Windows 11 on Arm（ARM64）rootfs，只有 APK 不够。
- 这个 Windows 能跑 **ARM64 和 x64** 两种 64 位程序：ARM64 原生运行；x64 走 Windows 11 on Arm 自带的 Prism 转译（PocketNT 0.2.0 起支持）。写或编译 exe 时两种架构都可选，别因为系统是 ARM64 就只做 ARM64 版。32 位 x86 程序不支持（缺 32 位系统 DLL，很多 x64 软件的安装器是 32 位的，要找 ARM64/x64 版）。
- 「设置」、Store、开始菜单、任务栏都是打包应用（UWP/XAML），目前不支持；打印、防火墙、任务计划等服务也不可用。系统配置改用 `pnt_exec`（命令行 / 注册表 / 控制面板）。GPU 与 D3D11 表现依赖手机芯片。
- 默认 10 fps，高帧率/高画质增加功耗。
- 局域网转发密钥每次插件启动更换，旧地址/密钥失效。

---

## License

MIT

- assets/7zip/7z2606-arm64.exe：7-Zip（LGPL），Igor Pavlov。
- pntview.exe / pntwatch.exe 为本仓库代码编译产物。
- PocketNT 与 Windows 镜像归各自权利人所有，本仓库不分发镜像。
