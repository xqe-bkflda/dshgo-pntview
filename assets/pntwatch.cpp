// pntwatch: Windows (ARM64, PocketNT) watchdog for pntview.exe.
// One instance only. Checks every 2s whether pntview.exe exists and its heartbeat
// file (D:\PocketNT\pntview.conf.hb, rewritten by pntview every 2s) is fresh; if the
// process is gone it starts it again, if it hangs it kills and restarts it.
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

static DWORD find_pntview() {
    DWORD found = 0;
    HANDLE snap = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0);
    if (snap == INVALID_HANDLE_VALUE) return 0;
    PROCESSENTRY32W pe{}; pe.dwSize = sizeof pe;
    if (Process32FirstW(snap, &pe)) do {
        if (_wcsicmp(pe.szExeFile, L"pntview.exe") == 0) { found = pe.th32ProcessID; break; }
    } while (Process32NextW(snap, &pe));
    CloseHandle(snap);
    return found;
}

static void kill_all_pntview() {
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

static bool spawn_view(const std::wstring& dir, const std::wstring& exe) {
    STARTUPINFOW si{}; si.cb = sizeof si;
    PROCESS_INFORMATION pi{};
    wchar_t eline[512];
    wcsncpy(eline, exe.c_str(), 511); eline[511] = 0;
    bool ok = CreateProcessW(exe.c_str(), eline, nullptr, nullptr, FALSE, CREATE_NO_WINDOW, nullptr, dir.c_str(), &si, &pi) != 0;
    if (ok) { CloseHandle(pi.hThread); CloseHandle(pi.hProcess); }
    return ok;
}

// Age in seconds of the heartbeat file's last write, using the file system clock so a
// concurrently rewritten file can never read as "missing".
static bool hb_age_seconds(const std::wstring& p, double& age) {
    WIN32_FILE_ATTRIBUTE_DATA d{};
    if (!GetFileAttributesExW(p.c_str(), GetFileExInfoStandard, &d)) return false;
    ULARGE_INTEGER m; m.LowPart = d.ftLastWriteTime.dwLowDateTime; m.HighPart = d.ftLastWriteTime.dwHighDateTime;
    FILETIME nf; GetSystemTimeAsFileTime(&nf);
    ULARGE_INTEGER n; n.LowPart = nf.dwLowDateTime; n.HighPart = nf.dwHighDateTime;
    age = n.QuadPart > m.QuadPart ? double(n.QuadPart - m.QuadPart) / 1e7 : 0.0;
    return true;
}

int WINAPI wWinMain(HINSTANCE, HINSTANCE, PWSTR, int) {
    std::wstring dir = dir_of_self();
    std::wstring lower = dir;
    for (auto &c : lower) c = (wchar_t)towlower(c);
    if (lower.size() >= 8 && lower.compare(lower.size() - 8, 8, L"\\startup") == 0) dir = dir.substr(0, dir.size() - 8);
    HANDLE mtx = CreateMutexW(nullptr, TRUE, L"Local\\PocketNTPntwatch");
    if (mtx && GetLastError() == ERROR_ALREADY_EXISTS) { slog(dir, "watchdog already running"); return 0; }
    std::wstring hbp = dir + L"\\pntview.conf.hb";
    std::wstring exe = dir + L"\\pntview.exe";
    slog(dir, "watchdog start");
    unsigned long long lastSpawn = 0, staleSince = 0;
    for (;;) {
        Sleep(2000);
        unsigned long long now = GetTickCount64();
        DWORD pid = find_pntview();
        if (!pid) {
            char msg[128]; snprintf(msg, sizeof msg, "pntview missing: starting (now=%llu)", now);
            slog(dir, msg);
            bool ok = spawn_view(dir, exe);
            slog(dir, ok ? "started pntview" : "start pntview failed");
            lastSpawn = GetTickCount64();
            staleSince = 0;
            Sleep(2000);
            continue;
        }
        double age = -1;
        bool have = hb_age_seconds(hbp, age);
        bool stale = !have || age > 20.0;
        if (!stale) { staleSince = 0; continue; }
        if (!staleSince) { staleSince = now; continue; }
        // Only restart after the staleness has lasted a while, and give a freshly
        // spawned pntview time to write its first heartbeat.
        if (now - staleSince < 8000) continue;
        if (lastSpawn && now - lastSpawn < 12000) continue;
        char msg[200];
        snprintf(msg, sizeof msg, "heartbeat stale (have=%d age=%.1fs): restarting", have ? 1 : 0, age);
        slog(dir, msg);
        kill_all_pntview();
        Sleep(1500);
        bool ok = spawn_view(dir, exe);
        slog(dir, ok ? "restarted pntview" : "restart failed");
        lastSpawn = GetTickCount64();
        staleSince = 0;
        Sleep(2000);
    }
}
