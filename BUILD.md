# pntview 构建命令

```bash
cd /root/workspace/pntview
/opt/python/lib/python3.12/site-packages/ziglang/zig c++ \
  -std=c++20 \
  -target aarch64-windows-gnu \
  -O2 -s \
  -fno-exceptions -fno-rtti \
  -municode -Wl,--subsystem,windows \
  -o pntview.exe pntview.cpp \
  -lws2_32 -luser32 -lgdi32 -ladvapi32 -lshell32
```

产物：`pntview.exe`（AArch64 Windows GUI，监听 127.0.0.1:8590）。
