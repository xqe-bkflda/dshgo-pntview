# pntview 更新记录

本次会话对 `/root/workspace/pntview/pntview.cpp` 的全部改动。基于原有功能（屏幕流/截图/鼠标/键盘 VK/命令执行/文件/进程列表/杀进程/配置）扩展。

## 编译

```bash
cd /root/workspace/pntview
/opt/python/lib/python3.12/site-packages/ziglang/zig c++ \
  -std=c++20 -target aarch64-windows-gnu -O2 -s \
  -fno-exceptions -fno-rtti -municode -Wl,--subsystem,windows \
  -o pntview.exe pntview.cpp \
  -lws2_32 -luser32 -lgdi32 -ladvapi32 -lshell32 -lole32 -lpsapi -liphlpapi
```

比原 BUILD.md 多了 `-lole32 -lpsapi -liphlpapi` 三个库。

产物：`pntview.exe`（PE32+ AArch64），最新一份 306688 字节，已拷贝到 `/sdcard/Download/DSH-Go/pntview.exe`。

## 新增 HTTP 端点

### /inject —— 注入全家桶

位置：`do_inject`（pntview.cpp），依赖的辅助函数：`hex_to_bytes`、`pick_thread`、`remote_module_base`、`remote_proc_addr`。

| op | 功能 | 参数 |
|---|---|---|
| （默认） | shellcode 注入：Alloc RW → Write → Protect 改 `PAGE_EXECUTE_READ` → `QueueUserAPC` | `pid, shellcode(hex) 或 POST 原始字节, tid(可选)` |
| `modules` | 枚举目标加载的模块（base/size/name） | `pid` |
| `threads` | 列出目标线程（tid/优先级） | `pid` |
| `read` | 读目标内存，`enc=hex|b64`，最大 1MB | `pid, addr, size, enc` |
| `write` | 改目标内存（自动改 RWX → 写 → 恢复原保护） | `pid, addr, data(hex) 或 POST` |
| `alive` | 目标进程是否存活 | `pid` |
| `scan` | 内存扫描（CE 式会话）：`mode=first` 全扫 / `mode=filter` 过滤 / `mode=reset` 清空；类型 int8/16/32/64、float、double；条件 eq/ne/lt/gt/le/ge | `pid, mode, type, cond, value` |
| `pointerderef` | 指针链解引用，`off=0x1C,0x14` 逗号分隔多级 | `pid, base, off` |
| `dllinject` | 远端 LoadLibraryW：从目标进程的 kernel32 里解析出 `LoadLibraryW` 地址（解析远端 PE 导出表，`remote_proc_addr`），分配路径字符串，APC 执行 | `pid, dll(Windows 路径), tid(可选)` |
| `status` | 列出目标已提交内存页（base/size/protect/state） | `pid` |
| `free` | 释放注入时分配的区域（清痕迹） | `pid, base` |

Scan 会话状态存于全局 `g_scan`（带锁），结果上限 65536 地址，filter 返回前 200 个地址。

### /windows —— 窗口操作

| op | 功能 |
|---|---|
| `list` | 枚举窗口（hwnd/pid/可见/标题/类名/矩形）；`pid` 缺省列全部 |
| `move` | 移动/调整（x,y,w,h，负值保持原值） |
| `top` | 置顶/取消置顶（`on=1/0`） |
| `show` | `mode=hide|min|max|restore|show` |
| `close` | 发 `WM_CLOSE` |
| `title` | 改窗口标题 |

### /keyboard —— 键盘输入

| op | 功能 |
|---|---|
| `text` | 逐字符 `KEYEVENTF_UNICODE` 输入（支持中文） |
| `key` | 组合键：`ctrl+s`、`enter`、`esc`、`tab`、方向键、`f1`-`f9`、`vk=XX`(hex) |

### /clipboard —— 剪贴板

`op=get` 读 UTF-16 文本；`op=set&text=` 或 POST 写入。

### /registry —— 注册表

| op | 功能 |
|---|---|
| `read` | `path=HKLM\...`，缺 `name` 枚举全部值，指定 `name` 读单个（REG_SZ/EXPAND_SZ/DWORD/QWORD/BINARY） |
| `write` | `type=sz|expand_sz|dword|qword|binary` |
| `delete` | 删值或删整键（`name` 空） |

支持根：HKLM / HKCU（默认）/ HKCR / HKU。

持久化示例（配合抓包代理）：

```
HKCU\Software\Microsoft\Windows\CurrentVersion\Internet Settings
  ProxyEnable = 1 (dword)
  ProxyServer = 127.0.0.1:8899
```

### /strings —— 目标内存字符串搜索

```bash
/strings?pid=N&pattern=hello          # ASCII
/strings?pid=N&pattern=hello&enc=u16  # UTF-16LE
/strings?pid=N&pattern=x&base=0x...   # 只搜一个区域
```

返回命中地址列表（上限 200）。1MB 块读入、步进搜索。默认搜本进程，指定 `pid` 搜目标。

### /sysinfo —— 系统信息

| op | 返回 |
|---|---|
| `env` | 全部环境变量（JSON 对象） |
| `disks` | 盘符/类型/总/剩余 GB |
| `net` | 主机名 + 本机所有 IPv4/IPv6 |
| `uptime` | 开机毫秒数 |

### /proc 扩展

- 新 op `tree`：进程树，`{pid,ppid,name,depth,children[...]}` 嵌套结构；`root=cmd.exe` 只看某进程子树；孤儿进程（父不在表里）也作根。

### /net —— 网络与抓包

| op | 功能 |
|---|---|
| `tcp` | `GetExtendedTcpTable(TCP_TABLE_OWNER_PID_ALL)`，每条带 pid/进程名/状态 |
| `udp` | `GetExtendedUdpTable(UDP_TABLE_OWNER_PID)` |
| `capture` | HTTP 抓包代理（见下） |

**抓包代理**（`capture_proxy_thread`）：

- `/net?op=capture&port=8899&start=1` 启动（主循环 `ensure_capture_proxy()` 拉起线程）
- `/net?op=capture&op2=fetch` 取日志；`start=0` 停止
- 明文 HTTP：记录方法/URL/前 8 个头 + 转发全文
- HTTPS：记录 `CONNECT host:port`（SNI 级），不解密（隧道转发）
- 环形 500 条

## 头文件/库变动

- 新增 `#include <iphlpapi.h>`、`#include <functional>`
- 链接新增 `-lole32`（COM，原有代码就需要但原来没链）、`-lpsapi`（EnumProcessModules）、`-liphlpapi`（连接表）

## PocketNT 环境要点（读内核源码得出的结论）

1. **跨进程内存全通**：`NtRead/WriteVirtualMemory` 走 Linux `process_vm_readv/writev`（PocketNT `kernel/src/nt/vm.cpp:334`），无拦截层
2. **跨进程 `NtCreateThreadEx` 被封**（`nt/process.cpp:806` 返回 NOT_SUPPORTED），只能走 APC 注入
3. **APC 执行时机**：目标线程须处于 alertable 等待（GUI 程序主线程常见）；纯忙循环线程不会触发
4. **无完整性校验/无 EDR hook**：内核 grep 不到 wintrust/WinVerifyTrust 实现；AMSII/ETW/Defender 均未实现
5. **抓包上限**：PocketNT 无内核包过滤（无 WFP/WinDivert），透明抓全流量做不到；只能连接表（元数据）+ HTTP 代理（内容，需程序显式走代理）
6. shellcode 位宽：ARM64 原生程序用 ARM64 机器码；x64 程序（Prism 翻译）用 x64 机器码

## 部署

1. `/sdcard/Download/DSH-Go/pntview.exe` → 拷入 PocketNT 挂载盘（如 `D:\PocketNT\`）
2. 杀旧实例（`/proc?op=kill&name=pntview.exe` 或任务管理器）
3. 启动新版；key 在 `D:\PocketNT\pntview.conf` 的 `key=` 行

## 已知小问题

- `g_accepts++` / `g_thread_fail++` 是 volatile LONG，编译有 deprecation 警告（原有代码，未动）
- `/strings` 大内存目标扫描较慢（逐 1MB 块），后续可加并发
- 注册表 `delete` 整键时用 `RegDeleteTreeW(k, nullptr)` 删当前键下全部值

---

# 追加批次（2027-01-01）

## /windows 新增 op

- `msg`：伪造窗口消息。`msg=0x0111&wp=菜单ID` 点菜单/按钮，`post=0` 用 SendMessage（同步）。常用消息表用 `op=msglist` 查
- `msglist`：返回常用消息常量提示（WM_COMMAND/WM_SYSCOMMAND/WM_KEYDOWN/WM_CHAR/WM_CLOSE...）

## /fs 新增 op=watch —— 文件监视

```bash
/fs?op=watch&dir=D:\PocketNT&filter=*.save&start=1&subtree=1   # 启动
/fs?op=watch&op2=fetch&clear=1                                  # 取事件并清空
/fs?op=watch&start=0                                            # 停止
```

ReadDirectoryChangesW 后台线程，事件 `action|path|tick`（added/removed/modified/renamed_*），环形 1000 条。

## /inject 新增 op

- `hookinfo`：读目标 addr 前 16 字节，带 ARM64 指令初判提示（bl/blr/ret 等）
- `timehook`：
  - `addr=gtickfrozen&value=N`：自动解析目标 kernel32!GetTickCount64，patch 成 `movz w0,#N; ret`（冻结时间为常数 N，0-65535）
  - `addr=0x...&data=<hex>`：任意函数开头 patch（自己给字节）
  - ARM64 GetTickCount64 前 8 字节 patch 模板：`movz w0,#imm` = `0x52800000|(imm<<5)` + `C0 03 5F D6`(ret)

## /persist —— 持久化端点（新）

| op | 功能 |
|---|---|
| `runlist` | 枚举现有自启动：HKCU/HKLM Run、IFEO Debugger、AppInit_DLLs |
| `run` | 写 Run 键（`hive=hklm` 可选，默认 HKCU）：`name=T&cmd=D:\x.exe` |
| `run-clear` | 删 Run 键值 |
| `ifeo` | 写 IFEO Debugger（`exe=notepad.exe&debugger=loader.exe --target real.exe`） |
| `ifeo-clear` | 删 IFEO 键 |
| `appinit` | 设 HKLM AppInit_DLLs + LoadAppInit_DLLs=1（仅 user32 链接的 GUI 程序加载） |
| `appinit-clear` | 清除 |
| `hijack` | 返回代理 DLL 的 C++ 模板（转发导出 + DllMain 里起 payload 线程），`target=version.dll` 指定被劫持的系统 DLL |

## 鉴权

所有端点（含本轮新增）都在 `handle_request` 的 `authorized(req)` 统一拦截之内，key 必填，无需补。

# 追加批次 2（2027-01-01 02:14）

## 修复

1. `/windows` `msglist` 原先排在 hwnd 校验之后，没 hwnd 会先 400；已挪到校验前。`msg` 回复里 `"msg":"0x0x0111"` 的双 0x 去掉。
2. `remote_proc_addr` 用文件偏移（raw pointer）翻译 RVA，对已映射镜像全错 → LoadLibraryW / GetTickCount64 全解析失败。改为映射后 RVA 直读（`rva2off = rva`）。dllinject 与 timehook 的 gtick/gtickfrozen 因此真正可用。
3. `timehook` 的 `gtick/gtickfrozen` 快捷名会被开头 `!addr || data.empty()` 误拒；已放行这两个占位符。
4. `/persist hijack` 原始字符串模板里混进了 C++ 拼接残留行，输出已是纯 C++ 源码。

## 实测（pid=105888 pntshell.exe）

- gtickfrozen：解析到 kernel32!GetTickCount64 = 0x20b5ce1690，patch 8 字节成功；scan first int32==1234 命中 33 处，filter 保留 33，reset 清空。
- modules/threads/status/read/alive/pointerderef 全通。
- /fs watch start/fetch/stop、/persist runlist/hijack、/windows msglist/msg 全通。

产物：pntview.exe 329728 B，sha256 94b0d2813e7b9d7ee2195f68e23938ad6e5e201341b44007547d2006c08af5a3（/sdcard/Download/DSH-Go/ 与 /sdcard/PocketNT/ 已同步，运行中的就是这版）。
