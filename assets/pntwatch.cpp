// pntwatch: a small Windows (ARM64, PocketNT) watchdog for pntview.exe.
// pntview writes D:\PocketNT\pntview.hb every 2 s with GetTickCount64(). When that
// number stops moving (pntview hung or gone), pntwatch kills and restarts pntview.
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <tlhelp32.h>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string>

static std::wstring dir_of_self() {
    wchar_t p[MAX_PATH] = {};
    DWORD n = GetModuleFileNameW(nullptr, p, MAX_PATH);
    std::wstring s(p, n);
    size_t i = s.find_last_of(L"\\/");
    return i == std::wstring::npos ? L"." : s.substr(0, i);
}

static void slog(const std::wstring& dir, const char* line) {
    std::wstring f = dir + L"\\pntwatch.log";
    FILE* fp = _wfopen(f.c_str(), L"a");
    if (!fp) return;
    SYSTEMTIME t; GetLocalTime(&t);
    fprintf(fp, "%04d-%02d-%02d %02d:%02d:%02d %s\n", t.wYear, t.wMonth, t.wDay, t.wHour, t.wMinute, t.wSecond, line);
    fclose(fp);
}

int WINAPI wWinMain(HINSTANCE, HINSTANCE, PWSTR, int) {
    std::wstring dir = dir_of_self();
    // When started from D:\PocketNT\startup, use the parent folder.
    std::wstring lower = dir;
    for (auto &c : lower) c = (wchar_t)towlower(c);
    if (lower.size() >= 8 && lower.compare(lower.size() - 8, 8, L"\\startup") == 0) dir = dir.substr(0, dir.size() - 8);
    std::wstring hbp = dir + L"\\pntview.conf.hb";
    std::wstring exe = dir + L"\\pntview.exe";
    slog(dir, "watchdog start");
    Sleep(20000);
    unsigned long long started = GetTickCount64();
    int faults = 0;
    for (;;) {
        Sleep(4000);
        unsigned long long now = GetTickCount64();
        unsigned long long tick = 0;
        int have = 0;
        FILE* fp = _wfopen(hbp.c_str(), L"rb");
        if (fp) {
            if (fscanf(fp, "%llu", &tick) == 1) have = 1;
            fclose(fp);
        }
        // Fresh heartbeat = pntview is alive. The tick it writes is GetTickCount64 of the same
        // Windows session, so `now - tick` is how long ago it last wrote.
        bool stale;
        if (have && tick <= now + 1000) stale = (now > tick + 20000);
        else stale = (now - started > 45000);  // no heartbeat file yet / nonsense
        if (!stale) { faults = 0; continue; }
        ++faults;
        if (faults < 2) continue;  // wait one extra cycle before acting
        faults = 0;
        char msg[160];
        snprintf(msg, sizeof msg, "stale heartbeat (have=%d, tick=%llu, now=%llu): restarting",
                 have, tick, now);
        slog(dir, msg);
        // kill the hung instance, wait, start a fresh one
        {
            HANDLE snap = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
            if (snap != INVALID_HANDLE_VALUE) {
                PROCESSENTRY32W pe{}; pe.dwSize = sizeof pe;
                if (Process32FirstW(snap, &pe)) do {
                    if (_wcsicmp(pe.szExeFile, L"pntview.exe") == 0) {
                        HANDLE h = OpenProcess(PROCESS_TERMINATE, FALSE, pe.th32ProcessID);
                        if (h) { TerminateProcess(h, 1); CloseHandle(h); }
                    }
                } while (Process32NextW(snap, &pe));
                CloseHandle(snap);
            }
        }
        Sleep(2500);
        STARTUPINFOW si2{}; si2.cb = sizeof si2;
        PROCESS_INFORMATION pi2{};
        wchar_t eline[512];
        wcsncpy(eline, exe.c_str(), 511); eline[511] = 0;
        if (CreateProcessW(exe.c_str(), eline, nullptr, nullptr, FALSE, CREATE_NO_WINDOW, nullptr, dir.c_str(), &si2, &pi2)) {
            slog(dir, "restarted pntview");
            CloseHandle(pi2.hThread); CloseHandle(pi2.hProcess);
        } else {
            char e[64]; snprintf(e, sizeof e, "restart failed, err %lu", GetLastError());
            slog(dir, e);
        }
        started = GetTickCount64();
        Sleep(8000);
    }
}
