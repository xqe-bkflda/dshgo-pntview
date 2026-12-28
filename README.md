# dsh-pntview

> 让手机上的 AI 直接「看见并操作」[PocketNT](https://github.com/everettjf/PocketNT) 里的 Windows 11 桌面。

![PocketNT View](https://img.shields.io/badge/PocketNT-Windows%20on%20Android-blue)
![DSH Go](https://img.shields.io/badge/dsh--go-plugin-00b4d8)
![Arch](https://img.shields.io/badge/arch-ARM64-7c3aed)

`dsh-pntview` 是 [dsh-go](https://github.com/DeepSeek-AI/DeepSeek-Harness) 手机端的本地插件。它在 PocketNT 的 Windows 侧运行一个自研的 ARM64 窗口程序 `pntview.exe`，把真实桌面画面编码成 JPEG，通过本机 HTTP 提供给插件；插件再把看屏、点击、输入、文件、命令这些能力包成 26 个工具交给 AI，同时提供一个可交互的原生面板和浏览器观看页。

不需要 Root，不需要第二条 ADB，不需要在 Windows 侧装任何驱动或第三方服务。画面来自 PocketNT 自己的 GDI 桌面帧缓冲，AI 看到的和你在手机屏幕上看到的是同一块桌面。

---

## 它能做什么

### 1. 真正的桌面级 Computer Use

- `GetDC(NULL)` + `BitBlt` 直取 PocketNT 桌面帧缓冲，支持后台抓帧：就算 PocketNT 窗口不在前台，也会强制合成并读出当前画面。
- 自带 C++17 baseline JPEG 编码器（`assets/jpeg_encoder.h`，4:4:4、固定 Huffman、可调画质），不依赖 Windows 自带 WIC 编码器，画质和体积可控。
- 默认 10 fps、质量 90、原始分辨率；`pnt_config` 可以实时调 fps / quality / maxwidth（例如 `maxwidth=960` 省流量，0 为原始分辨率），无需重启。

### 2. 完整输入闭环

AI 看一帧图，就能直接按 Windows 屏幕坐标操作：

| 工具 | 能力 |
| --- | --- |
| `pnt_tap` | 左/右/中键、单击双击、长按、Ctrl/Shift/Alt 组合 |
| `pnt_move` / `pnt_drag` / `pnt_wheel` | 指针移动、拖拽、纵向/横向滚轮 |
| `pnt_key` | 按键名或 VK 码，支持组合键与单独按下/抬起 |
| `pnt_text` | Unicode 逐字输入，换行自动按 Enter |

输入经 `/input` 转成 `SendInput`，所以在 PocketNT 里点开始菜单、拖窗口、在浏览器里打字、玩游戏都和手点一样。

### 3. 不只是投屏：把 Windows 当成一台可操作的机器

- **看**：`pnt_snap` 抓帧存到 `/tmp/pntview/snap-*.jpg`，也可以直接用浏览器打开 `http://127.0.0.1:8590/?key=<密钥>` 看实时 MJPEG 流。
- **跑**：`pnt_exec` 执行 `cmd /c` 命令并返回输出/退出码/耗时；`pnt_run` 用 ShellExecute 启动任意程序或文件；`pnt_proc` 查进程、按 PID/名称结束。
- **文件**：`pnt_ls`、`pnt_read`、`pnt_write`、`pnt_delete`、`pnt_upload`、`pnt_download`、`pnt_zip`（用系统自带 tar.exe，支持 zip/7z/tar/gz）。手机和 Windows D: 之间的文件可以双向搬运。
- **管**：`pnt_status`、`pnt_config`、`pnt_revive`、`pnt_log`、`pnt_lan`、`pnt_lan_key`。

### 4. 一键准备虚拟机与部署常用软件（后台不阻塞）

`pnt_vm` 负责准备 PocketNT 运行环境：后台解析 GitHub 最新 Release，下载 APK（依次尝试直连与加速站），同时按 32 线程分段下载对应的 Windows 11 简体中文镜像（从该版本的 `WindowsImage.java` 解析地址与校验值）。APK 与镜像进度分开记录，APK 下完立刻标记 `apkDone` 并提示用户安装，镜像继续在后台下载。`op=status` 查进度，`op=cancel` 中断任务并删除未完成的文件。

`pnt_deploy` 负责把软件装进 PocketNT 的 Windows：

| 调用 | 结果 |
| --- | --- |
| `pnt_deploy pntview` | 复制 `pntview.exe` + `pntwatch.exe` 到 `手机存储/PocketNT/` |
| `pnt_deploy 7zip` | 静默安装内置 7-Zip 26.06 ARM64 到 `C:\Program Files\7-Zip` |
| `pnt_deploy browser` | 后台下载 PaleMoon 64 位版并解压到 `C:\Program Files\palemoon` |
| `pnt_deploy vlc` | 后台下载 VLC 官方 winarm64 7z 并解压到 `C:\Program Files\vlc` |
| `pnt_deploy status` / `pnt_jobs` | 查看后台任务进度、百分比、速度、阶段、错误 |

下载走独立子进程，支持断点续传（`.part`），进度每 0.5 秒落盘，AI 发完命令立刻返回，可以一边下载一边继续聊天。

### 5. 局域网投屏、看门狗与自启动

- `pnt_lan action=on` 把桌面转发到 `0.0.0.0:8591`，局域网设备（电脑、平板）打开链接先输一次性密钥就能看画面并操作，密钥每次插件启动重新随机生成，不落盘。
- `pntwatch.exe` 监控心跳文件 `pntview.conf.hb` 的修改时间（超过 20 秒未更新且持续 8 秒才算卡死），`pntview.exe` 消失或卡死时自动结束并重启它；单实例运行，新启动的 `pntview` 有 12 秒宽限。`pnt_revive` 也可以手动触发检查。
- 首次运行 `pntview.exe` 会自动把 `PocketNTView` 和 `PocketNTWatch` 写入当前用户的 `HKCU\Software\Microsoft\Windows\CurrentVersion\Run`，之后每次打开虚拟机随桌面自动启动。
- 除首页外所有 HTTP 接口都要求 `X-Pnt-Key` 密钥（32 位十六进制，首次启动自动生成写在 `pntview.conf`），局域网转发另有一层独立密钥 + HttpOnly Cookie。

### 6. 原生面板

面板里直接看用户名、端口、系统、管理员状态、局域网地址和密钥，可以填端口点「连接并保存」，也可以点「刷新」「复制密钥」。

---

## 前置准备：安装 PocketNT 与 Windows 镜像

这个插件只负责「转发和操作」，**PocketNT 本体和 Windows 镜像需要单独准备**。

### 下载 PocketNT APK

到 PocketNT 的 [Releases](https://github.com/everettjf/PocketNT/releases) 页下载最新版 APK（本文写作时为 **v0.2.5**，文件名 `PocketNT-0.2.5.apk`）：

- 直达：[PocketNT-0.2.5.apk](https://github.com/everettjf/PocketNT/releases/download/v0.2.5/PocketNT-0.2.5.apk)
- 历史版本：[PocketNT Releases](https://github.com/everettjf/PocketNT/releases)

要求 Android 12+，ARM64 设备；16KB 页的设备 App 会先提示。已知深度测试机是 Pixel 10 Pro，其他机型（Adreno / Mali / Xclipse GPU）体验可能不同。

### 准备 Windows 11 ARM64 镜像

首次打开 App 时按引导从微软下载 Windows 11 Pro ARM64 镜像（约 4 GB），App 会校验 SHA-256，再由 `pntsetup` 解包生成 rootfs。镜像和下载进度由 App 自身管理，不能替换成裁剪版——`WindowsImage` 只认官方文件的精确大小与校验值。

想省空间可以自己用 `python3 scripts/make_rootfs.py --image win11_arm64.esd --lang en-US --out rootfs --small` 做约 600 MB 的纯控制台版，或加 `--edge` 带上 Edge。

---

## 安装本插件

```bash
git clone https://github.com/xqe-bkflda/dsh-pntview.git
dsh plugin --profile web add /path/to/dsh-pntview
```

或者直接下载本仓库 ZIP 解压后执行 `dsh plugin --profile web add <目录>`。

也可以把整个目录放进 `$DSH_HOME/dsh-go/plugins/dsh-pntview`。

**装完请在 dsh-go App 的「引擎」页重启一次引擎**，让插件工具与面板加载。

---

## 首次运行

1. 对 AI 说「我要控制虚拟机」，让它调用 `pnt_vm op=start`：APK 与 Windows 镜像在后台下载，`pnt_vm op=status` 可看进度。APK 就绪后点开安装（`/sdcard/Download/DSH-Go/PocketNT-<版本>.apk`），首次打开 App 按引导完成镜像导入。
2. 让 AI 执行 `pnt_deploy pntview`，把 `pntview.exe` 和 `pntwatch.exe` 复制到 `手机存储/PocketNT/`（在 PocketNT 的 Windows 里就是 `D:\PocketNT\`）。
3. 在 Windows 里运行一次 `D:\PocketNT\pntview.exe`（或让 AI 执行 `pnt_run path="D:\PocketNT\pntview.exe"`）。首次运行会自动写入开机自启动项，并拉起看门狗 `pntwatch.exe`；以后打开 PocketNT 虚拟机，两者随桌面自动启动。
4. 看面板或用 `pnt_status` 确认连接。默认监听 `127.0.0.1:8590`，密钥在 `D:\PocketNT\pntview.conf`（手机路径 `/sdcard/PocketNT/pntview.conf`）。
5. 现在直接对 AI 说「看看现在屏幕上是什么」「点一下开始菜单搜 notepad 并打开」即可。

### 浏览器直接看

手机浏览器打开 `http://127.0.0.1:8590/?key=<pntview.conf 里的 key>`，可以看到实时画面并用鼠标/键盘操作；局域网设备用 `pnt_lan action=on` 获得的地址和一次性密钥访问。

---

## 配置

配置文件 `D:\PocketNT\pntview.conf`：

```ini
port=8590
key=<32 hex chars>
fps=10
quality=90
maxwidth=0
```

- `fps`、`quality`、`maxwidth`：`pnt_config` 可通过 `/config` **实时生效**并写回配置文件。
- `port`、`key`：需要重启 `pntview.exe` 生效。面板上的「连接并保存」也走同一份文件。
- `maxwidth=0` 表示原始分辨率；截图/画面缩放时注意点击坐标仍是 Windows 屏幕坐标，`pnt_tap` 会自动换算。

---

## 架构

```
[手机 AI / dsh-go App]
        |  面板 + 26 个 pnt_* 工具（Node 插件 lib/index.js）
        v
[127.0.0.1:<port>]   <---->   [pntview.exe (ARM64 Windows GUI)]
        ^                         | GetDC(NULL) + BitBlt -> BGRX
        |                         | 自研 baseline JPEG 编码器
  lib/lan.js (可选局域网代理)       | HTTP: /stream /snap.jpg /input /config
                                  |       /status /exec /fs /proc
                                  +--> ws2_32 -> AFD -> Android socket
        [pntwatch.exe] -- 读心跳 pntview.conf.hb，卡死时重启 pntview
```

PocketNT 的每个 Windows 进程实际是一个共享内核地址空间的 Linux 进程，seccomp 只放行宿主代码本身的 `svc`，其余系统调用都陷入内核交给 `pntview` 这类 Windows 程序处理；因此 `pntview.exe` 用的是标准 Win32 GDI 和 Winsock，不需要任何特殊权限。

---

## 从源码构建 pntview.exe

仓库里已经附带编译好的 `assets/pntview.exe` 与 `assets/pntwatch.exe`，一般不需要自己编。要改源码时用 Zig：

```bash
cd assets
/opt/python/lib/python3.12/site-packages/ziglang/zig c++ \
  -std=c++20 \
  -target aarch64-windows-gnu \
  -O2 -s \
  -fno-exceptions -fno-rtti \
  -municode -Wl,--subsystem,windows \
  -o pntview.exe pntview.cpp \
  -lws2_32 -luser32 -lgdi32 -ladvapi32 -lshell32
```

详见 [BUILD.md](BUILD.md)。`pntwatch.cpp` 同理，只需链接 `-lkernel32 -lshell32`。

---

## 目录结构

```
.
├── lib/
│   ├── index.js        # 26 个工具、原生面板、配置读写
│   ├── dl_worker.mjs   # 后台下载与软件安装（断点续传 + 进度落盘）
│   ├── vm_worker.mjs   # 后台解析版本、下载 APK 与 Windows 镜像（分段多线程）
│   └── lan.js          # 局域网代理、一次性密钥、观看页
├── assets/
│   ├── pntview.cpp     # Windows 侧抓屏 + HTTP 服务源码
│   ├── pntwatch.cpp    # 看门狗源码
│   ├── jpeg_encoder.h  # 自研 baseline JPEG 编码器
│   ├── pntview.exe     # 预编译 ARM64 Windows GUI
│   ├── pntwatch.exe    # 预编译 ARM64 Windows GUI
│   └── 7zip/
│       └── 7z2606-arm64.exe  # 内置 7-Zip ARM64，供部署任务使用
├── package.json
├── cordis.patch.yml
└── BUILD.md
```

---

## 已知限制

- 首次需要在 Windows 里手动运行一次 `pntview.exe` 以写入自启动项，之后随桌面自动启动。
- 需要 PocketNT 已装好 Windows 11 ARM64 rootfs；仅有 APK 还不够。
- PocketNT 本身仍在快速迭代：x86 32 位程序不支持，Store/UWP、打印、防火墙、任务计划等服务不可用；GPU 与 D3D11 表现依赖具体手机芯片。
- 帧率默认 10 fps，高帧率/高画质会增加手机功耗，按需用 `pnt_config` 调整。
- 局域网转发默认开启时密钥每次插件启动更换，旧地址/密钥会失效，用 `pnt_lan_key` 取最新的。

---

## 许可

插件自身代码 MIT。

- `assets/7zip/7z2606-arm64.exe`：7-Zip（LGPL），版权归 Igor Pavlov。
- `pntview.exe` / `pntwatch.exe` 为本仓库自研代码编译产物。
- PocketNT 与 Windows 镜像归各自权利人所有，本插件不分发 Windows 镜像。

---

## 致谢

[everettjf/PocketNT](https://github.com/everettjf/PocketNT) —— 没有这个用户态 NT 内核，就没有在 Android 上原生跑 ARM64 Windows 的可能。
