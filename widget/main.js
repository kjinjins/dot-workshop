// 도트 작업실 바탕화면 위젯.
// Claude 세션(dot-workshop 모드)이 남기는 ~/.claude/dot-workshop/sessions/*.json 을 읽어 그림과 사용량 링을 그린다.
const { app, BrowserWindow, ipcMain, Menu, screen } = require('electron')
const fs = require('fs')
const path = require('path')
const store = require('./store')

const BASE_W = 296
const BASE_H = 176
const ROOT = path.join(require('os').homedir(), '.claude', 'dot-workshop') // 모드가 상태를 남기는 곳
const SESSIONS = path.join(ROOT, 'sessions')
const CONFIG = path.join(ROOT, 'widget-config.json')
const FRESH_MS = 3 * 60 * 1000 // 이보다 오래 소식 없는 세션은 일 안 하는 걸로
const OLD_MS = 3 * 24 * 60 * 60 * 1000 // 이보다 오래된 파일은 지움

// 개발용: 화면에 띄우지 않고 페이지를 PNG로 찍기
//   electron . --dw-snap <html 파일> <out.png> <w> <h> <waitMs> [누를 선택자]
const capIdx = process.argv.indexOf('--dw-snap')
if (capIdx >= 0) {
  const [url, out, w, h, wait, click] = process.argv.slice(capIdx + 1)
  app.whenReady().then(async () => {
    try {
      const cw = new BrowserWindow({ show: false, width: +w, height: +h, transparent: true, frame: false })
      await cw.loadFile(url)
      if (click) {
        await new Promise(r => setTimeout(r, 500))
        await cw.webContents.executeJavaScript(`document.querySelector(${JSON.stringify(click)}).click()`)
      }
      await new Promise(r => setTimeout(r, +wait))
      fs.writeFileSync(out, (await cw.webContents.capturePage()).toPNG())
    } catch (e) {
      fs.writeFileSync(out + '.err', String(e.stack))
    }
    app.exit(0)
  })
} else if (!app.requestSingleInstanceLock()) app.quit()

let win = null
let config = { x: null, y: null, onTop: true, scale: 1 }
try {
  config = { ...config, ...JSON.parse(fs.readFileSync(CONFIG, 'utf8')) }
} catch {}
const saveConfig = () => {
  try {
    fs.writeFileSync(CONFIG, JSON.stringify(config))
  } catch {}
}

function readState() {
  let working = false
  let limits = []
  let limitsAt = 0
  let sessions = 0
  const now = Date.now()
  let files = []
  try {
    files = fs.readdirSync(SESSIONS).filter(f => f.endsWith('.json'))
  } catch {}
  for (const f of files) {
    const full = path.join(SESSIONS, f)
    try {
      const s = JSON.parse(fs.readFileSync(full, 'utf8'))
      const age = now - (s.updatedAt || 0)
      if (age > OLD_MS) {
        fs.unlinkSync(full)
        continue
      }
      if (!s.ended && age < FRESH_MS) {
        sessions++
        if (s.working) working = true
      }
      if (Array.isArray(s.limits) && s.limits.length && s.updatedAt > limitsAt) {
        limits = s.limits
        limitsAt = s.updatedAt
      }
    } catch {}
  }
  const t = transcripts(now)
  if (t.working) working = true
  sessions = Math.max(sessions, t.sessions)
  return { working, limits, sessions }
}

// 모드 없이도 모든 Claude Code 대화(이미 열려 있던 대화 포함)를 본다:
// ~/.claude/projects/<폴더>/<대화>.jsonl 의 마지막 기록이 '답 끝'이 아니면 일하는 중
const PROJECTS = path.join(require('os').homedir(), '.claude', 'projects')
const TX_RECENT = 10 * 60 * 1000 // 이보다 오래 안 바뀐 대화는 멈춘 것으로
const TX_LIVE = 15 * 1000 // 방금 쓰였으면 일하는 중
const txCache = new Map() // 파일 → { mtime, size, busy }
let txList = []
let txListAt = 0
function transcripts(now) {
  if (now - txListAt > 5000) { // 목록은 5초마다만 다시 훑기
    txListAt = now
    txList = []
    try {
      for (const d of fs.readdirSync(PROJECTS, { withFileTypes: true })) {
        if (!d.isDirectory()) continue
        const dir = path.join(PROJECTS, d.name)
        try {
          for (const f of fs.readdirSync(dir)) if (f.endsWith('.jsonl')) txList.push(path.join(dir, f))
        } catch {}
      }
    } catch {}
  }
  let working = false
  let sessions = 0
  for (const f of txList) {
    let st
    try { st = fs.statSync(f) } catch { continue }
    const age = now - st.mtimeMs
    if (age > TX_RECENT) { txCache.delete(f); continue }
    sessions++
    if (age < TX_LIVE) { working = true; continue }
    let c = txCache.get(f)
    if (!c || c.mtime !== st.mtimeMs || c.size !== st.size) {
      c = { mtime: st.mtimeMs, size: st.size, busy: lastBusy(f, st.size) }
      txCache.set(f, c)
    }
    if (c.busy) working = true
  }
  return { working, sessions }
}

// 파일 끝부분만 읽어 마지막 대화 기록이 '아직 일하는 중'인지
function lastBusy(file, size) {
  const len = Math.min(size, 256 * 1024)
  let text = ''
  try {
    const fd = fs.openSync(file, 'r')
    const buf = Buffer.alloc(len)
    fs.readSync(fd, buf, 0, len, size - len)
    fs.closeSync(fd)
    text = buf.toString('utf8')
  } catch { return false }
  const lines = text.split('\n')
  for (let i = lines.length - 1; i >= 1; i--) {
    const l = lines[i]
    if (!l.includes('"type":"user"') && !l.includes('"type":"assistant"')) continue
    let j
    try { j = JSON.parse(l) } catch { continue }
    if (j.isSidechain) continue
    if (j.type === 'assistant') {
      const r = j.message && j.message.stop_reason
      return r !== 'end_turn' && r !== 'stop_sequence' && r !== 'refusal'
    }
    if (j.type === 'user') {
      if (j.isMeta || j.isCompactSummary) continue
      const s = JSON.stringify(j.message && j.message.content) || ''
      if (s.includes('Request interrupted by user')) return false
      if (s.includes('<local-command') || s.includes('<command-name>')) return false
      return true
    }
  }
  return false
}

function size() {
  return { width: Math.round(BASE_W * config.scale), height: Math.round(BASE_H * config.scale) }
}

function create() {
  const { width, height } = size()
  const area = screen.getPrimaryDisplay().workArea
  const x = config.x ?? area.x + area.width - width - 24
  const y = config.y ?? area.y + area.height - height - 8
  win = new BrowserWindow({
    x, y, width, height,
    title: ' ',
    transparent: true,
    backgroundColor: '#00000000',
    frame: false,
    thickFrame: false, // Windows가 위쪽에 하얀 제목 줄을 그리지 않게
    focusable: false, // 눌러도 활성 창이 되지 않음 → 제목 줄이 다시 안 그려지고 다른 창 포커스도 안 뺏음
    roundedCorners: false,
    // resizable:false 인 투명 창은 Windows에서 제목 줄이 다시 그려지는 문제가 있어, 켜 두고 크기를 고정
    resizable: true,
    minWidth: width,
    maxWidth: width,
    minHeight: height,
    maxHeight: height,
    maximizable: false,
    minimizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    hasShadow: false,
    alwaysOnTop: config.onTop,
    show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false },
  })
  win.setMenu(null)
  win.on('page-title-updated', e => e.preventDefault()) // 창 제목 글자가 안 뜨게
  // 가게 창이 열린 채 다른 프로그램을 누르면(WM_ACTIVATEAPP) Windows가 위젯 위쪽에 하얀 제목 줄을 그려 버린다 → 그때마다 다시 그림
  if (process.platform === 'win32') win.hookWindowMessage(0x001c, () => refreshWidget())
  // 진단용: DW_MSGLOG 환경 변수가 있으면 창 신호를 기록
  if (process.env.DW_MSGLOG && process.platform === 'win32') {
    const names = { 0x0006: 'ACTIVATE', 0x0086: 'NCACTIVATE', 0x0085: 'NCPAINT', 0x001c: 'ACTIVATEAPP', 0x0083: 'NCCALCSIZE', 0x0014: 'ERASEBKGND', 0x031f: 'DWMNCRENDERINGCHANGED', 0x0047: 'WINDOWPOSCHANGED' }
    for (const m of Object.keys(names)) {
      win.hookWindowMessage(+m, (wp) => {
        try { fs.appendFileSync(process.env.DW_MSGLOG, `${Date.now()} ${names[m]} ${wp ? wp.readInt32LE(0) : ''}\n`) } catch {}
      })
    }
  }
  win.loadFile(path.join(__dirname, 'index.html'))
  win.webContents.on('did-finish-load', () => {
    win.webContents.setZoomFactor(config.scale)
    last = ''
    push()
    win.webContents.send('equip', store.get().eq)
    win.showInactive()
  })
}

let last = ''
let working = false
function push() {
  if (!win) return
  const s = readState()
  working = s.working
  const key = JSON.stringify(s)
  if (key === last) return
  last = key
  win.webContents.send('state', s)
}

let dragOrigin = null
ipcMain.on('drag-start', () => {
  if (win) dragOrigin = win.getPosition()
})
ipcMain.on('drag-move', (_e, dx, dy) => {
  if (!win || !dragOrigin) return
  const { width, height } = size()
  win.setBounds({ x: dragOrigin[0] + dx, y: dragOrigin[1] + dy, width, height })
})
ipcMain.on('drag-end', () => {
  if (!win) return
  const [x, y] = win.getPosition()
  config.x = x
  config.y = y
  saveConfig()
  dragOrigin = null
})

function setScale(s) {
  config.scale = s
  saveConfig()
  const [x, y] = win.getPosition()
  const sz = size()
  win.setMinimumSize(sz.width, sz.height)
  win.setMaximumSize(sz.width, sz.height)
  win.setBounds({ x, y, ...sz })
  win.webContents.setZoomFactor(s)
}

ipcMain.on('menu', () => {
  const login = app.getLoginItemSettings({ path: process.execPath, args: [__dirname] }).openAtLogin
  Menu.buildFromTemplate([
    { label: `코인 ${store.get().coins}`, enabled: false },
    { label: '뽑기', click: () => openShop('gacha') },
    { label: '합성', click: () => openShop('synth') },
    { label: '가방 (꾸미기)', click: () => openShop('bag') },
    { label: '상점', click: () => openShop('shop') },
    { type: 'separator' },
    { label: '항상 위에 두기', type: 'checkbox', checked: config.onTop, click: m => {
      config.onTop = m.checked
      win.setAlwaysOnTop(m.checked)
      saveConfig()
    } },
    { label: '크기', submenu: [
      { label: '작게', type: 'radio', checked: config.scale === 1, click: () => setScale(1) },
      { label: '보통', type: 'radio', checked: config.scale === 1.4, click: () => setScale(1.4) },
      { label: '크게', type: 'radio', checked: config.scale === 1.8, click: () => setScale(1.8) },
    ] },
    { label: '컴퓨터 켤 때 자동 실행', type: 'checkbox', checked: login, click: m => {
      app.setLoginItemSettings({ openAtLogin: m.checked, path: process.execPath, args: [__dirname] })
    } },
    { type: 'separator' },
    { label: '위젯 끄기', click: () => app.quit() },
  ]).popup({ window: win, callback: () => refreshWidget() })
})

// ── 가게 창 ──
let shop = null
function openShop(tab) {
  if (shop && !shop.isDestroyed()) {
    shop.webContents.send('tab', tab)
    shop.show()
    shop.focus()
    return
  }
  shop = new BrowserWindow({
    width: 460,
    height: 560,
    title: '클로드 작업실 가게',
    backgroundColor: '#1B1E24',
    autoHideMenuBar: true,
    resizable: false,
    maximizable: false,
    alwaysOnTop: config.onTop,
    show: false,
    webPreferences: { preload: path.join(__dirname, 'shop-preload.js'), contextIsolation: true, nodeIntegration: false },
  })
  shop.setMenu(null)
  shop.loadFile(path.join(__dirname, 'shop.html'), { query: { tab } })
  shop.once('ready-to-show', () => {
    shop.show()
    shop.focus()
  })
  shop.on('closed', () => {
    shop = null
    refreshWidget()
  })
}

// 가게 창이 닫힐 때 Windows가 위젯 위쪽에 하얀 줄을 남기는 일이 있어, 위젯을 한 번 숨겼다 다시 보여 깨끗이 다시 그린다
let refreshing = false
function refreshWidget() {
  if (!win || win.isDestroyed()) return
  if (refreshing) return
  refreshing = true
  setTimeout(() => {
    const b = { x: config.x ?? win.getBounds().x, y: config.y ?? win.getBounds().y, ...size() }
    win.hide()
    setTimeout(() => {
      win.showInactive()
      win.setBounds(b) // 다시 보일 때 크기·위치가 바뀌는 일이 있어 원래대로
      refreshing = false
      win.setAlwaysOnTop(config.onTop)
      win.webContents.invalidate()
    }, 60)
  }, 120)
}

function changed(equipChanged) {
  const s = store.get()
  if (shop && !shop.isDestroyed()) shop.webContents.send('save', s)
  if (equipChanged && win) win.webContents.send('equip', s.eq)
}

ipcMain.handle('shop:get', () => store.get())
ipcMain.handle('shop:pull', (_e, n) => {
  const r = store.pull(n)
  changed(false)
  return r
})
ipcMain.handle('shop:synth', (_e, ids) => {
  const r = store.synth(ids)
  changed(false)
  return r
})
ipcMain.handle('shop:offers', () => store.offers())
ipcMain.handle('shop:buyOffer', (_e, i) => {
  const r = store.buyOffer(i)
  changed(false)
  return r
})
ipcMain.handle('shop:equip', (_e, kind, id) => {
  const r = store.equip(kind, id)
  changed(true)
  return r
})

// 클로드가 일하는 동안 코인 벌기
setInterval(() => {
  if (!working) return
  const got = store.work(1000)
  if (got > 0) {
    if (win) win.webContents.send('coin', got)
    changed(false)
  }
}, 1000)

if (capIdx < 0) app.whenReady().then(() => {
  fs.mkdirSync(SESSIONS, { recursive: true })
  create()
  setInterval(push, 1000)
  if (process.argv.includes('--shop') || app.commandLine.hasSwitch('shop')) setTimeout(() => openShop('gacha'), 500) // 확인용: 켜자마자 가게 열기
})
app.on('before-quit', () => store.flushNow())
app.on('window-all-closed', () => {
  if (capIdx < 0) app.quit()
})
