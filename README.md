# dshgo-pntview

> DSH Go 手机端插件：让 AI 看见并操作 [PocketNT](https://github.com/everettjf/PocketNT) 里的 Windows 11 桌面。

[PocketNT](https://github.com/everettjf/PocketNT) 是一个在 Android 上原生运行 ARM64 Windows 11 的用户态 NT 内核。本插件在 Windows 侧运行一个自研的 ARM64 程序 `pntview.exe`，把桌面画面以 MJPEG / JPEG 提供给手机侧；插件把这些能力注册成 26 个 `pnt_*` 工具交给 AI，并附带原生面板、局域网转发和后台下载任务。

不需要 Root，不需要 ADB，也不需要在 Windows 里装任何驱动或第三方服务。

---

## 安装

```bash
git clone https://github.com/xqe-bkflda/dshgo-pntview.git
dsh plugin --profile web add /path/to/dshgo-pntview
```

或者把整个目录放到 `$DSH_HOME/dsh-go/plugins/dshgo-pntview`。

**装完在 dsh-go App 的「引擎」页重启一次引擎**，让工具和面板加载。

---

## 快速开始

1. 对 AI 说「我要控制虚拟机」，它会调用 `pnt_vm op=start`：
   - 后台解析 PocketNT 最新 Release，下载 APK（依次尝试 GitHub 直连和加速站）到 `/sdcard/Download/DSH-Go/`；
   - 同时按 32 线程分段下载对应的 Windows 11 简体中文镜像到 `/sdcard/Download/PocketNT/`；
   - APK 下完立刻标记 `apkDone`，AI 会提醒你点开安装，镜像继续在后台下；
   - `pnt_vm op=status` 查进度，`pnt_vm op=cancel` 中断并删除未完成的文件。
2. 装好 APK，首次打开按 App 引导导入 Windows 镜像（需要 rootfs 解包，耗时较长）。
3. 对 AI 说「部署 pntview」，它会调用 `pnt_deploy pntview`，把 `pntview.exe` 和 `pntwatch.exe` 复制到 `/sdcard/PocketNT/`（Windows 里是 `D:\PocketNT\`）。
4. 在 Windows 里运行一次 `D:\PocketNT\pntview.exe`（或让 AI 执行 `pnt_run path="D:\PocketNT\pntview.exe"`）。首次运行会把 `PocketNTView`、`PocketNTWatch` 写入当前用户的 `HKCU\Software\Microsoft\Windows\CurrentVersion\Run`，之后打开 PocketNT 虚拟机随桌面自动启动。
5. 用 `pnt_status` 或面板确认连上，然后直接说「看看现在屏幕上是什么」「点开始菜单搜 notepad 并打开」。

---

## 工具

### 看与操作

| 工具 | 作用 |
| --- | --- |
| `pnt_status` | 是否监听、屏幕/输出分辨率、帧号、端口、用户、系统、管理员状态 |
| `pnt_snap` | 抓一帧 JPEG 到 `/tmp/pntview/snap-*.jpg`，可临时指定 maxwidth / quality |
| `pnt_tap` | 点击：左/右/中键、单击/双击、长按、Ctrl/Shift/Alt 组合 |
| `pnt_move` / `pnt_drag` / `pnt_wheel` | 移动、拖拽、纵向/横向滚轮 |
| `pnt_key` | 按键名或 VK 码，支持组合键与单独按下/抬起 |
| `pnt_text` | Unicode 逐字输入，换行拆成 Enter |
| `pnt_config` | 实时改 fps / quality / maxwidth，写回配置文件 |

### 文件与命令

| 工具 | 作用 |
| --- | --- |
| `pnt_exec` | `cmd.exe /c` 执行命令并返回输出、退出码、耗时 |
| `pnt_run` | ShellExecute 启动程序或文件，可选等待结束 |
| `pnt_proc` | 列出进程、按 PID 或进程名结束 |
| `pnt_ls` / `pnt_read` / `pnt_write` / `pnt_delete` | Windows 侧文件读写删 |
| `pnt_upload` / `pnt_download` | 手机与 Windows 之间双向传文件 |
| `pnt_zip` | 用 Windows 自带 tar.exe 压缩/解压/列目录（zip、7z、tar、gz） |

### 部署与维护

| 工具 | 作用 |
| --- | --- |
| `pnt_vm` | 准备虚拟机：`op=start` 下载 APK 和 Windows 镜像，`op=status` 看进度，`op=cancel` 中断并删文件 |
| `pnt_deploy` | `target=pntview` 复制 pntview/pntwatch；`7zip` 装内置 7-Zip ARM64；`browser` 下载 PaleMoon 64 位；`vlc` 下载 VLC winarm64；`status` 看任务 |
| `pnt_jobs` | 查看 `pnt_deploy` 的后台任务进度、速度、阶段、错误 |
| `pnt_revive` | 检查 pntview 是否存活，端口不响应且心跳停止时提示由 pntwatch 处理 |
| `pnt_log` | 读 `D:\PocketNT\pntview.log` 尾部 |
| `pnt_lan` / `pnt_lan_key` | 局域网转发到 `0.0.0.0:8591`，查看一次性密钥 |

---

## 看门狗与自启动

- `pntview.exe` 每 2 秒把心跳写到 `D:\PocketNT\pntview.conf.hb`（先写临时文件再原子替换）。
- `pntwatch.exe` 每 2 秒检查一次：`pntview.exe` 进程不存在就启动它；心跳文件修改时间超过 20 秒、且持续 8 秒未恢复，就结束并重启 pntview。新启动的 pntview 有 12 秒宽限。看门狗自身用 `Local\PocketNTPntwatch` 互斥量保证单实例。
- `pntview.exe` 首次运行写入两个 Run 键：`PocketNTView`（pntview 本身）和 `PocketNTWatch`（看门狗，如果同目录存在）。PocketNT 0.2.5+ 会在桌面起来后执行这些键。
- 插件不再创建桌面快捷方式。

---

## 配置

配置文件在 `D:\PocketNT\pntview.conf`，手机里是 `/sdcard/PocketNT/pntview.conf`：

```ini
port=8590
key=<32 位十六进制>
fps=10
quality=60
maxwidth=960
```

- `fps`（1–60）、`quality`（1–95）、`maxwidth`（0 表示原始分辨率）可以通过 `pnt_config` 实时生效。
- `port`、`key` 需要重启 `pntview.exe`。面板上的「连接并保存」写的就是这份文件。
- 密钥首次启动自动生成；除首页外所有 HTTP 接口都要求 `X-Pnt-Key` 或 `?key=`。

---

## 面板与浏览器

- 原生面板显示用户名、端口、系统、管理员状态，可改端口并保存、刷新、复制密钥。
- 手机浏览器打开 `http://127.0.0.1:<port>/?key=<key>` 看实时画面并用鼠标键盘操作。
- 局域网设备用 `pnt_lan action=on` 得到的地址和一次性密钥访问，密钥每次插件启动重新生成。

---

## 架构

```
[AI / dsh-go App]
        |  26 个 pnt_* 工具 + 面板（lib/index.js）
        v
[127.0.0.1:<port>]  <--HTTP-->  [pntview.exe（ARM64 Windows GUI）]
        ^                            | GetDC(NULL) + BitBlt 抓屏
        |                            | 自带 baseline JPEG 编码器
  lib/lan.js（可选局域网代理）       | /stream /snap.jpg /input /config
                                     | /status /exec /fs /proc
                                     +--> ws2_32 -> AFD -> 宿主 socket
        [pntwatch.exe] -- 按心跳文件 mtime 判断，卡死或消失时重启 pntview
```

---

## 从源码构建

`pntview.exe` 和 `pntwatch.exe` 已预编译在 `assets/`。改源码后用 Zig 重新编译：

```bash
cd assets
ZIG=/opt/python/lib/python3.12/site-packages/ziglang/zig
$ZIG c++ -std=c++20 -target aarch64-windows-gnu -O2 -s \
  -fno-exceptions -fno-rtti -municode -Wl,--subsystem,windows \
  -o pntview.exe pntview.cpp \
  -lws2_32 -luser32 -lgdi32 -ladvapi32 -lshell32

$ZIG c++ -std=c++20 -target aarch64-windows-gnu -O2 -s \
  -fno-exceptions -fno-rtti -municode -Wl,--subsystem,windows \
  -o pntwatch.exe pntwatch.cpp -lkernel32 -lshell32
```

详见 [BUILD.md](BUILD.md)。

---

## 目录结构

```
.
├── lib/
│   ├── index.js        # 26 个工具、原生面板、配置读写、任务调度
│   ├── dl_worker.mjs   # pnt_deploy 后台下载与安装（断点续传 + 进度落盘）
│   ├── vm_worker.mjs   # pnt_vm 后台：解析版本、下载 APK 与 Windows 镜像
│   └── lan.js          # 局域网代理、一次性密钥、观看页
├── assets/
│   ├── pntview.cpp     # Windows 侧抓屏 + HTTP 服务
│   ├── pntwatch.cpp    # 看门狗
│   ├── jpeg_encoder.h  # baseline JPEG 编码器
│   ├── pntview.exe     # 预编译 ARM64 Windows GUI
│   ├── pntwatch.exe    # 预编译 ARM64 Windows GUI
│   └── 7zip/
│       └── 7z2606-arm64.exe
├── package.json
├── cordis.patch.yml
└── BUILD.md
```

---

## 已知限制

- 首次需要在 Windows 里手动运行一次 `pntview.exe` 以写入自启动项，之后随桌面自动启动。
- 需要 PocketNT 已装好 Windows 11 ARM64 rootfs，只有 APK 还不够。
- PocketNT 不支持 x86 32 位程序，Store/UWP、打印、防火墙、任务计划等服务不可用；GPU 与 D3D11 表现依赖手机芯片。
- 默认 10 fps，高帧率/高画质会增加功耗。
- 局域网转发的密钥每次插件启动更换，旧地址/密钥会失效。

---

## 许可

插件代码 MIT。

- `assets/7zip/7z2606-arm64.exe`：7-Zip（LGPL），版权归 Igor Pavlov。
- `pntview.exe` / `pntwatch.exe` 为本仓库代码编译产物。
- PocketNT 与 Windows 镜像归各自权利人所有，本仓库不分发 Windows 镜像。

## 致谢

[everettjf/PocketNT](https://github.com/everettjf/PocketNT)
