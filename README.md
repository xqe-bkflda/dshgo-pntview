# dshgo-pntview

**DSH Go 手机端插件** · 让 AI 直接操控手机上的 PocketNT Windows 11 虚拟机。

一句话就能让 AI 帮你装软件、下文件、开浏览器、写代码、点界面、看桌面。它把 Windows 的屏幕、键盘鼠标、文件系统、命令行全部接进 DSH，AI 看到的就是你看到的那块桌面。

> 这是 [DSH Go](https://github.com/xqe-bkflda) 手机 App 的本地插件，不是 Cordis 插件，也不是桌面端插件。

![pnt_snap 实际截图](screenshot.jpg)

*<sub>上面这张是 `pnt_snap` 抓到的 PocketNT 桌面：Windows 11 ARM64，960×432，JPEG</sub>*

---

## 它能做什么

- **看桌面**：`pnt_snap` 抓帧，浏览器打开实时 MJPEG 流，局域网设备也能看。
- **操作**：点击、双击、右键、拖拽、滚轮、组合键、逐字输入。AI 按屏幕坐标操作，和手点一样。
- **管机器**：执行 `cmd` 命令、启动程序、查杀进程、读写文件、手机与 Windows 互传、压缩解压。
- **装环境**：`pnt_vm` 后台下载 PocketNT APK 和 Windows 11 镜像；`pnt_deploy` 装 7-Zip、PaleMoon、VLC。
- **免维护**：看门狗 `pntwatch.exe` 自动拉起挂掉或卡死的 `pntview.exe`；首次运行自动写入开机自启。

---

## 装插件

一行：

```bash
curl -fsSL https://raw.githubusercontent.com/xqe-bkflda/dshgo-pntview/main/install.sh | sh
```

或者手动：

```bash
git clone https://github.com/xqe-bkflda/dshgo-pntview.git
cp -r dshgo-pntview "$DSH_HOME/dsh-go/plugins/dshgo-pntview"
dsh plugin --profile web add "$DSH_HOME/dsh-go/plugins/dshgo-pntview"
```

**装完在 DSH Go 的「引擎」页重启一次引擎。**

---

## 准备 PocketNT 和 Windows

PocketNT 本体和 Windows 镜像不在这个仓库里，插件只负责驱动。

### 1. 下载 APK 和镜像

对 AI 说一句「帮我准备 PocketNT 的 APK 和 Windows 镜像」，它会调用 `pnt_vm op=start`：

- 解析 PocketNT 最新 Release，下载 APK 到 `/sdcard/Download/DSH-Go/`；
- 同时按 32 线程分段下载对应的 Windows 11 简体中文镜像到 `/sdcard/Download/PocketNT/`；
- APK 下完立刻提示你安装，镜像继续在后台下，不阻塞对话；
- `pnt_vm op=status` 看进度，`pnt_vm op=cancel` 中断并删除未完成的文件。

也可以自己去 [PocketNT Releases](https://github.com/everettjf/PocketNT/releases) 下 APK，首次打开 App 按引导导入镜像。

### 2. 装 pntview

对 AI 说「部署 pntview」，它会调用 `pnt_deploy pntview`，把 `pntview.exe` 和 `pntwatch.exe` 复制到 `/sdcard/PocketNT/`（Windows 里是 `D:\PocketNT\`）。

然后在 Windows 里运行一次 `D:\PocketNT\pntview.exe`（或让 AI 执行 `pnt_run path="D:\PocketNT\pntview.exe"`）。首次运行会写入自启动项，之后每次打开虚拟机随桌面自动启动。

### 3. 确认连接

`pnt_status` 或面板里看到端口、系统、分辨率就通了。默认监听 `127.0.0.1:8590`，密钥在 `D:\PocketNT\pntview.conf`（手机里 `/sdcard/PocketNT/pntview.conf`）。

---

## 用起来

```
你：看看现在桌面上是什么
AI：pnt_snap() → 存一张图

你：打开开始菜单，搜 notepad 打开，写个 hello.txt
AI：pnt_tap(打开开始菜单)
    pnt_text("notepad")
    pnt_key("Enter")
    pnt_text("hello")
    pnt_key("ctrl+s")

你：帮我装个 7-Zip
AI：pnt_deploy(target="7zip")

你：在 Windows 里跑一下 ipconfig
AI：pnt_exec(cmd="ipconfig")
```

---

## 工具清单（26 个）

### 看与操作

| 工具 | 说明 |
|---|---|
| `pnt_status` | 是否监听、屏幕/输出分辨率、帧号、端口、用户、系统、管理员状态 |
| `pnt_snap` | 抓一帧 JPEG 到 `/tmp/pntview/snap-*.jpg`，可临时指定 maxwidth / quality |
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
| `pnt_exec` | `cmd.exe /c` 执行命令并返回输出、退出码、耗时 |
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
| `pnt_vm` | `op=start` 下载 APK 和 Windows 镜像，`op=status` 查进度，`op=cancel` 中断并删文件 |
| `pnt_deploy` | `pntview` 复制 pntview/pntwatch；`7zip` 装内置 7-Zip；`browser` 下 PaleMoon；`vlc` 下 VLC；`status` 看任务 |
| `pnt_jobs` | 查看 `pnt_deploy` 后台任务进度、速度、阶段、错误 |
| `pnt_revive` | 检查 pntview 是否存活，端口不响应且心跳停止时提示由 pntwatch 处理 |
| `pnt_log` | 读 `D:\PocketNT\pntview.log` 尾部 |
| `pnt_lan` | 局域网转发到 `0.0.0.0:8591` |
| `pnt_lan_key` | 取局域网转发的一次性密钥 |

---

## 面板与浏览器

- 原生面板显示用户名、端口、系统、管理员状态，可以改端口并保存、刷新、复制密钥。
- 手机浏览器打开 `http://127.0.0.1:<port>/?key=<key>`，看实时画面并用鼠标键盘操作。
- 局域网设备用 `pnt_lan action=on` 得到的地址和一次性密钥访问，密钥每次插件启动重新生成。

---

## 看门狗与自启动

- `pntview.exe` 每 2 秒写心跳到 `D:\PocketNT\pntview.conf.hb`（先写临时文件再原子替换）。
- `pntwatch.exe` 每 2 秒检查：pntview 进程没了就启动它；心跳文件修改时间超过 20 秒、持续 8 秒未恢复就结束并重启 pntview。新启动的 pntview 有 12 秒宽限。看门狗用互斥量保证单实例。
- `pntview.exe` 首次运行把 `PocketNTView`、`PocketNTWatch` 写入当前用户的 `HKCU\Software\Microsoft\Windows\CurrentVersion\Run`，PocketNT 0.2.5+ 会在桌面起来后执行。
- 插件不创建桌面快捷方式。

---

## 配置

`D:\PocketNT\pntview.conf`（手机里 `/sdcard/PocketNT/pntview.conf`）：

```ini
port=8590
key=<32 位十六进制>
fps=10
quality=60
maxwidth=960
```

- `fps`（1–60）、`quality`（1–95）、`maxwidth`（0 表示原始分辨率）通过 `pnt_config` 实时生效。
- `port`、`key` 需要重启 `pntview.exe`。
- 密钥首次启动自动生成；除首页外所有 HTTP 接口都要求 `X-Pnt-Key` 或 `?key=`。

---

## 排障

| 症状 | 原因 / 处理 |
|---|---|
| `pnt_status` 连不上 | Windows 里没运行 `pntview.exe`；或者端口不对。让 AI 执行 `pnt_deploy pntview` 再 `pnt_run` 一次 |
| 鉴权失败 401 | `pntview.conf` 里的密钥和运行中的 pntview 不一致。重启 pntview.exe |
| pntview 被杀后不恢复 | `pntwatch.exe` 没在跑。重新运行 `D:\PocketNT\pntwatch.exe` |
| 打开虚拟机后没自动启动 | 首次需要手动运行一次 `pntview.exe` 写入自启项；PocketNT 0.2.5 以下不支持 Run 键 |
| 画面很卡/很糊 | `pnt_config` 调低 fps / quality / maxwidth |
| 工具列表里没有 `pnt_*` | 插件没加载。重启 DSH Go 引擎 |

---

## 源码结构

```
dshgo-pntview/
├── lib/
│   ├── index.js        # 26 个工具、原生面板、配置读写、任务调度
│   ├── dl_worker.mjs   # pnt_deploy 后台下载与安装
│   ├── vm_worker.mjs   # pnt_vm 后台：解析版本、下载 APK 与镜像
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

- 首次需要在 Windows 里手动运行一次 `pntview.exe` 写入自启项，之后随桌面自动启动。
- 需要 PocketNT 已装好 Windows 11 ARM64 rootfs，只有 APK 不够。
- PocketNT 不支持 x86 32 位程序，Store/UWP、打印、防火墙、任务计划等服务不可用；GPU 与 D3D11 表现依赖手机芯片。
- 默认 10 fps，高帧率/高画质增加功耗。
- 局域网转发密钥每次插件启动更换，旧地址/密钥失效。

---

## License

MIT

- `assets/7zip/7z2606-arm64.exe`：7-Zip（LGPL），Igor Pavlov。
- `pntview.exe` / `pntwatch.exe` 为本仓库代码编译产物。
- PocketNT 与 Windows 镜像归各自权利人所有，本仓库不分发镜像。
