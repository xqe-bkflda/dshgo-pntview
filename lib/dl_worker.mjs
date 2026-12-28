// Background worker for pnt_deploy: downloads a file (with resume + progress file)
// and then performs the installation inside PocketNT via pntview's HTTP API.
// Usage: node dl_worker.mjs <jobFile> <logFile>
// The plugin spawns this detached; progress lives in <jobFile> (JSON) so the
// main plugin thread is never blocked.
import fs from 'node:fs'
import path from 'node:path'
import http from 'node:http'
import { fileURLToPath } from 'node:url'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const ASSET_7Z = path.join(HERE, '..', 'assets', '7zip', '7z2606-arm64.exe')
const PHONE = process.env.PNTVIEW_PHONE_DIR || '/sdcard/PocketNT'
const DOWNLOADS = path.join(PHONE, 'downloads')
const CONF = path.join(PHONE, 'pntview.conf')
const SEVENZ = 'C:\\Program Files\\7-Zip\\7z.exe'

const jobFile = process.argv[2]
const logFile = process.argv[3] || `${jobFile}.log`
let state = {}
try { state = JSON.parse(fs.readFileSync(jobFile, 'utf8')) } catch {}

function log(msg) {
  try { fs.appendFileSync(logFile, `${new Date().toISOString()} ${msg}\n`) } catch {}
}
function save(patch) {
  Object.assign(state, patch, { pid: process.pid, updated: new Date().toISOString() })
  const text = JSON.stringify(state, null, 2)
  try {
    const tmp = `${jobFile}.tmp`
    fs.writeFileSync(tmp, text)
    fs.renameSync(tmp, jobFile)
  } catch {
    try { fs.writeFileSync(jobFile, text) } catch {}
  }
}

function fmtMB(n) { return `${(n / 1048576).toFixed(1)} MB` }

async function headTotal(url) {
  try {
    const r = await fetch(url, { method: 'HEAD', redirect: 'follow' })
    try { await r.body?.cancel() } catch {}
    const len = Number(r.headers.get('content-length') || 0)
    if (r.ok && len > 0) return len
  } catch (e) { log(`HEAD failed: ${e?.message || e}`) }
  try {
    const r = await fetch(url, { headers: { Range: 'bytes=0-0' }, redirect: 'follow' })
    const cr = r.headers.get('content-range') || ''
    try { await r.body?.cancel() } catch {}
    const m = cr.match(/\/(\d+)\s*$/)
    if (r.ok && m) return Number(m[1])
    const len = Number(r.headers.get('content-length') || 0)
    if (r.ok && len > 0) return len
  } catch (e) { log(`range probe failed: ${e?.message || e}`) }
  return 0
}

async function download() {
  const dest = state.dest
  const part = `${dest}.part`
  if (!dest) throw new Error('job has no dest')
  fs.mkdirSync(path.dirname(dest), { recursive: true })
  let total = Number(state.total) || 0
  if (!total) total = await headTotal(state.url)
  save({ total, phase: 'downloading', message: '连接下载源…' })
  log(`download ${state.url} -> ${dest} total=${total}`)

  if (fs.existsSync(dest)) {
    const have0 = fs.statSync(dest).size
    if (have0 > 0 && (!total || have0 === total)) {
      if (!total) total = have0
      save({ total, bytes: have0, percent: 100, speed: 0 })
      log('dest already present, skip download')
      return
    }
  }
  let have = fs.existsSync(part) ? fs.statSync(part).size : 0
  if (total && have > total) { fs.truncateSync(part, 0); have = 0 }
  if (total && have === total) {
    fs.renameSync(part, dest)
    save({ bytes: have, percent: 100, speed: 0 })
    return
  }

  const headers = {}
  if (have > 0) headers.Range = `bytes=${have}-`
  const res = await fetch(state.url, { headers, redirect: 'follow' })
  if (!res.ok || !res.body) throw new Error(`下载失败 HTTP ${res.status}`)
  let append = have > 0 && res.status === 206
  if (!append) {
    have = 0
    // drop any old partial
    if (fs.existsSync(part)) fs.unlinkSync(part)
  }
  if (!total) {
    const len = Number(res.headers.get('content-length') || 0)
    if (len) total = len + have
  }
  const ws = fs.createWriteStream(part, { flags: append ? 'a' : 'w' })
  const reader = res.body.getReader()
  let downloaded = have
  let lastT = Date.now()
  let lastB = downloaded
  let speed = 0
  let lastSave = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    const chunk = Buffer.from(value)
    if (!ws.write(chunk)) await new Promise((r) => ws.once('drain', r))
    downloaded += chunk.length
    const now = Date.now()
    if (now - lastSave >= 500) {
      lastSave = now
      const dt = (now - lastT) / 1000
      if (dt > 0.3) { speed = Math.round((downloaded - lastB) / dt); lastT = now; lastB = downloaded }
      const percent = total ? Math.round((downloaded / total) * 1000) / 10 : 0
      save({ bytes: downloaded, total, percent, speed, phase: 'downloading', message: '下载中' })
      log(`downloaded ${downloaded}/${total} (${percent}%) ${speed} B/s`)
    }
  }
  await new Promise((resolve, reject) => ws.end((err) => (err ? reject(err) : resolve())))
  const finalSize = fs.statSync(part).size
  if (total && finalSize !== total) throw new Error(`下载大小不一致 ${finalSize}/${total}`)
  fs.renameSync(part, dest)
  save({ bytes: finalSize, total: total || finalSize, percent: 100, speed: 0, phase: 'downloaded', message: `下载完成（${fmtMB(finalSize)}）` })
  log(`download complete ${finalSize}`)
}

// ---------------------------------------------------------------- pntview HTTP

function readConf() {
  const out = { port: 8590, key: '' }
  try {
    for (const line of fs.readFileSync(CONF, 'utf8').split(/\r?\n/)) {
      const i = line.indexOf('=')
      if (i < 0) continue
      const k = line.slice(0, i).trim()
      const v = line.slice(i + 1).trim()
      if (k === 'port') out.port = parseInt(v, 10) || 8590
      else if (k === 'key') out.key = v
    }
  } catch {}
  return out
}

function pntReq(p, { method = 'GET', timeoutMs = 20000 } = {}) {
  return new Promise((resolve) => {
    let done = false
    const fin = (r) => { if (done) return; done = true; resolve(r) }
    try {
      const c = readConf()
      const hasBody = method !== 'GET' && method !== 'HEAD'
      const req = http.request({
        host: '127.0.0.1', port: c.port, path: p, method,
        agent: false,
        headers: { 'X-Pnt-Key': c.key, Connection: 'close', ...(hasBody ? { 'Content-Length': 0 } : {}) },
      }, (res) => {
        const chunks = []
        res.on('data', (d) => chunks.push(d))
        res.on('end', () => fin({ ok: res.statusCode >= 200 && res.statusCode < 300, status: res.statusCode, body: Buffer.concat(chunks) }))
        res.on('error', (e) => fin({ ok: false, error: String(e?.message || e) }))
      })
      req.setTimeout(timeoutMs, () => { req.destroy(); fin({ ok: false, error: 'timeout' }) })
      req.on('error', (e) => fin({ ok: false, error: String(e?.code || e?.message || e) }))
      req.end()
    } catch (e) { fin({ ok: false, error: String(e?.message || e) }) }
  })
}

async function pntJson(p, opts) {
  const r = await pntReq(p, opts)
  if (r.error) return { ok: false, error: r.error }
  try {
    const j = JSON.parse(r.body.toString('utf8'))
    return j
  } catch { return { ok: false, error: `bad json (HTTP ${r.status})` } }
}

async function statWin(p) {
  return pntJson(`/fs?op=stat&path=${encodeURIComponent(p)}`, { timeoutMs: 10000 })
}
async function runWin(file, args, timeoutSec = 300) {
  const q = `/fs?op=run&path=${encodeURIComponent(file)}&args=${encodeURIComponent(args)}&wait=1&timeout=${timeoutSec}`
  return pntJson(q, { timeoutMs: (timeoutSec + 20) * 1000 })
}
async function execWin(cmd, timeoutSec = 120) {
  // cmd.exe /c 的引号规则：命令以引号开头又带其他引号时，会把首尾引号剥掉导致把空格分开。
  // 外面再包一层引号即可（标准做法：cmd /c ""C:\Program Files\...\7z.exe" ..."）。
  // 以非引号开头的命令（move/copy 链）保持原样。
  const wrapped = cmd.trim().startsWith('"') ? `"${cmd}"` : cmd
  const q = `/exec?op=exec&cmd=${encodeURIComponent(wrapped)}&timeout=${timeoutSec}`
  return pntJson(q, { method: 'POST', timeoutMs: (timeoutSec + 15) * 1000 })
}

async function ensure7z() {
  let st = await statWin(SEVENZ)
  if (st.ok) return SEVENZ
  const installer = path.join(DOWNLOADS, '7z2606-arm64.exe')
  if (!fs.existsSync(installer)) {
    try { fs.copyFileSync(ASSET_7Z, installer) } catch (e) { log(`copy 7z asset failed: ${e?.message || e}`) }
  }
  if (!fs.existsSync(installer)) throw new Error('缺少内置 7zip 安装包')
  save({ phase: 'installing', message: '安装 7-Zip…' })
  log('installing 7-Zip')
  const r = await execWin('D:\\PocketNT\\downloads\\7z2606-arm64.exe /S', 180)
  if (!r.ok) throw new Error(`7-Zip 安装失败：${r.error || r.out || 'unknown'}`)
  st = await statWin(SEVENZ)
  if (!st.ok) throw new Error('7-Zip 安装后没找到 7z.exe')
  log('7-Zip installed')
  return SEVENZ
}

// ---------------------------------------------------------------- installers

async function install7zip() {
  save({ phase: 'installing', message: '检查 / 安装 7-Zip…' })
  const sevenz = await ensure7z()
  save({ phase: 'done', percent: 100, message: `7-Zip 已安装：${sevenz}` })
}

async function installBrowser() {
  const exe = 'C:\\Program Files\\palemoon\\palemoon.exe'
  let st = await statWin(exe)
  if (st.ok) { save({ phase: 'done', percent: 100, message: `PaleMoon 已安装：${exe}` }); return }
  const sevenz = await ensure7z()
  save({ phase: 'installing', message: '解压 PaleMoon…', percent: null })
  log('extracting palemoon')
  // 用 exec（cmd /c + CreateProcess，会真的等 7z 结束）；/fs?op=run 的 wait 对 7z 会提前返回
  const cmd = `"${sevenz}" x -y -o"C:\\Program Files" "D:\\PocketNT\\downloads\\palemoon-win64.7z"`
  const r = await execWin(cmd, 300)
  if (!r.ok) throw new Error(`解压失败：${r.error || r.out || ''}`)
  st = await statWin(exe)
  if (!st.ok) throw new Error(`解压后没找到 ${exe}`)
  save({ phase: 'done', percent: 100, message: `PaleMoon 已安装：${exe}` })
}

async function installPotplayer() {
  const exe = 'C:\\Program Files\\PotPlayer\\PotPlayerMini64.exe'
  let st = await statWin(exe)
  if (st.ok) { save({ phase: 'done', percent: 100, message: `PotPlayer 已安装：${exe}` }); return }
  const sevenz = await ensure7z()
  const archive = 'D:\\PocketNT\\downloads\\PotPlayerPortable_1.7.22980.paf.exe'
  const tmp = 'C:\\Program Files\\_PotPlayerTmp'
  save({ phase: 'installing', message: '解压 PotPlayer（约 217 MB，64 位版）…', percent: null })
  log('extracting potplayer 64-bit part')
  let r = await execWin(`"${sevenz}" x -y -o"${tmp}" "${archive}" "App/PotPlayer" "App/DefaultData/PotPlayerMini64.ini"`, 600)
  if (!r.ok) throw new Error(`解压 PotPlayer 失败：${r.error || r.out || ''}`)
  log('moving potplayer into place')
  const cmd = `move "${tmp}\\App\\PotPlayer" "C:\\Program Files\\PotPlayer" & copy /Y "${tmp}\\App\\DefaultData\\PotPlayerMini64.ini" "C:\\Program Files\\PotPlayer\\PotPlayerMini64.ini" & rmdir /s /q "${tmp}"`
  r = await execWin(cmd, 180)
  if (!r.ok) throw new Error(`安放 PotPlayer 失败：${r.error || r.out || ''}`)
  st = await statWin(exe)
  if (!st.ok) throw new Error(`安装后没找到 ${exe}`)
  save({ phase: 'done', percent: 100, message: `PotPlayer 已安装：${exe}（64 位便携版，直接运行这个 exe）` })
}

// ---------------------------------------------------------------- main

async function main() {
  save({ phase: 'starting', error: '', message: '启动' })
  log(`worker start kind=${state.kind} pid=${process.pid}`)
  const kind = String(state.kind || 'download')
  if (state.url) await download()
  if (kind === '7zip') await install7zip()
  else if (kind === 'browser') await installBrowser()
  else if (kind === 'potplayer') await installPotplayer()
  if (state.phase !== 'done') save({ phase: 'done', percent: 100, message: state.message || '完成' })
  log('worker done')
}

main().catch((e) => {
  const msg = String(e?.message || e)
  log(`ERROR ${e?.stack || msg}`)
  save({ phase: 'error', error: msg, message: `失败：${msg}` })
  process.exitCode = 1
})
