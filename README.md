# dsh-pntview

dsh-go 手机端插件：把 [PocketNT](https://github.com/everettjf/PocketNT) 的 Windows 桌面转发出来，供 AI 在对话里看屏、点击、输入、操作文件与执行命令。

## 原理

PocketNT 里运行一个 ARM64 Windows 程序 `pntview.exe`，用 `GetDC(NULL)` + `BitBlt` 抓桌面帧，编码成 JPEG 后在 `127.0.0.1:<port>` 提供 HTTP 服务（MJPEG、截图、输入、文件、命令、进程、配置）。插件（DSH 引擎里的 Node）读同一份配置 `D:\PocketNT\pntview.conf` 并通过 HTTP 调用它。

`pntwatch.exe` 是看门狗：心跳文件 `pntview.conf.hb` 停止更新时负责重启 `pntview.exe`。

端口和密钥在 `D:\PocketNT\pntview.conf`（手机路径 `/sdcard/PocketNT/pntview.conf`）。改端口后重启 Windows 里的 `pntview.exe` 生效。

## 安装

```bash
dsh plugin --profile web add <本目录>
```

也可以把整个目录放到 `$DSH_HOME/dsh-go/plugins/dsh-pntview` 后执行上面的命令。装完在 App 的「引擎」页重启一次引擎，让插件加载。

## 首次使用

1. 用 `pnt_deploy pntview` 把 `pntview.exe`、`pntwatch.exe` 复制到 `手机存储/PocketNT/`（Windows 里是 `D:\PocketNT\`）。
2. **每次打开 PocketNT 虚拟机后，都要在 Windows 里手动运行 `D:\PocketNT\pntview.exe` 和 `D:\PocketNT\pntwatch.exe`**（两者都要开）。
3. 面板里填端口点「连接并保存」，或直接让 AI 改 `pntview.conf` 并重启 `pntview.exe`。

## 工具

| 工具 | 作用 |
| --- | --- |
| `pnt_status` | 状态、分辨率、帧号、用户、系统、管理员、部署文件、局域网转发 |
| `pnt_revive` | 检查/处理挂死 |
| `pnt_deploy` | `pntview` / `7zip` / `browser` / `potplayer` / `status` |
| `pnt_jobs` | 查看后台下载与安装进度 |
| `pnt_snap` | 抓一帧截图到 `/tmp/pntview/snap-日期时间.jpg` |
| `pnt_tap` / `pnt_move` / `pnt_drag` / `pnt_wheel` / `pnt_key` / `pnt_text` | 鼠标与键盘输入（CUA 风格参数） |
| `pnt_exec` | 在 Windows 里执行 `cmd /c` 命令并返回输出 |
| `pnt_run` / `pnt_proc` | 启动程序、查看/结束进程 |
| `pnt_ls` / `pnt_read` / `pnt_write` / `pnt_delete` / `pnt_upload` / `pnt_download` / `pnt_zip` | 文件操作 |
| `pnt_config` / `pnt_lan` / `pnt_lan_key` / `pnt_log` | 配置、局域网转发与日志 |

`pnt_deploy` 的后台任务：
- `7zip`：静默安装内置 7-Zip 26.06 ARM64 到 `C:\Program Files\7-Zip`
- `browser`：下载 PaleMoon 64 位 7z 并解压到 `C:\Program Files\palemoon`
- `potplayer`：下载 PotPlayerPortable 并解出 64 位版到 `C:\Program Files\PotPlayer`（1.7.22980 的 PAF 安装器是 32 位，PocketNT 跑不了，所以直接解包）

## 构建 pntview.exe

见 [BUILD.md](BUILD.md)。源码在 `assets/pntview.cpp`、`assets/pntwatch.cpp`、`assets/jpeg_encoder.h`。

## 许可

插件代码 MIT；`assets/7zip/7z2606-arm64.exe` 来自 7-Zip（LGPL），版权归原作者。
