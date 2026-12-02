// 코인·가방·장착 저장과 뽑기·합성·구매 규칙 (메인 프로세스 전용).
const fs = require('fs')
const path = require('path')
const { LIST, BY_ID, ECON, DEFAULT_EQUIP } = require('./items')

const FILE = path.join(require('os').homedir(), '.claude', 'dot-workshop', 'save.json')

function fresh() {
  const inv = {}
  for (const it of LIST) if (it.base) inv[it.id] = 1
  return { coins: 0, earned: 0, workMs: 0, pulls: 0, sinceLegend: 0, inv, eq: { ...DEFAULT_EQUIP } }
}

let save = fresh()
try {
  const s = JSON.parse(fs.readFileSync(FILE, 'utf8'))
  save = { ...fresh(), ...s, inv: { ...fresh().inv, ...(s.inv || {}) }, eq: { ...DEFAULT_EQUIP, ...(s.eq || {}) } }
} catch {}

// 없어진 아이템(예전 버전) 정리
for (const id of Object.keys(save.inv)) if (!BY_ID[id]) delete save.inv[id]
for (const k of Object.keys(DEFAULT_EQUIP)) {
  const id = save.eq[k]
  if (id !== null && (!BY_ID[id] || !save.inv[id])) save.eq[k] = DEFAULT_EQUIP[k]
}

let dirty = false
function persist() {
  dirty = true
}
setInterval(() => {
  if (!dirty) return
  dirty = false
  try {
    fs.writeFileSync(FILE + '.tmp', JSON.stringify(save))
    fs.renameSync(FILE + '.tmp', FILE)
  } catch {}
}, 2000)

function flushNow() {
  try {
    fs.writeFileSync(FILE, JSON.stringify(save))
  } catch {}
}

// 일한 시간 → 코인. 새로 번 코인 수를 돌려준다.
function work(ms) {
  save.workMs += ms
  const per = ECON.secondsPerCoin * 1000
  let got = 0
  while (save.workMs >= per) {
    save.workMs -= per
    save.coins += 1
    save.earned += 1
    got++
  }
  persist()
  return got
}

const pool = r => LIST.filter(i => i.rarity === r && !i.base)
const pickOf = r => {
  const p = pool(r)
  return p[Math.floor(Math.random() * p.length)]
}

function rollRarity() {
  if (save.sinceLegend + 1 >= ECON.pityLegend) return 4
  let x = Math.random() * 100
  for (let r = 4; r >= 1; r--) {
    if (x < ECON.rates[r]) return r
    x -= ECON.rates[r]
  }
  return 1
}

function give(id) {
  const isNew = !save.inv[id]
  save.inv[id] = (save.inv[id] || 0) + 1
  return isNew
}

function pull(n) {
  const cost = n === 10 ? ECON.pull10 : ECON.pull1 * n
  if (save.coins < cost) return { error: '코인이 모자라요' }
  save.coins -= cost
  const out = []
  for (let k = 0; k < n; k++) {
    let r = rollRarity()
    // 10회 뽑기 마지막은 희귀 이상 보장
    if (n === 10 && k === 9 && out.every(o => o.rarity === 1) && r === 1) r = 2
    save.pulls++
    save.sinceLegend = r === 4 ? 0 : save.sinceLegend + 1
    const it = pickOf(r)
    out.push({ id: it.id, rarity: r, isNew: give(it.id) })
  }
  persist()
  return { items: out }
}

// 같은 등급 3개 → 한 등급 위 1개. ids는 재료 3개(중복 가능).
function synth(ids) {
  if (!Array.isArray(ids) || ids.length !== ECON.synthNeed) return { error: '3개를 골라 주세요' }
  const items = ids.map(id => BY_ID[id])
  if (items.some(i => !i)) return { error: '없는 아이템' }
  const r = items[0].rarity
  if (items.some(i => i.rarity !== r)) return { error: '같은 등급끼리만 돼요' }
  if (r >= 4) return { error: '전설은 합성할 수 없어요' }
  const need = {}
  for (const id of ids) need[id] = (need[id] || 0) + 1
  for (const id in need) {
    // 장착 중이거나 기본 아이템은 1개 남겨야 함
    const keep = save.eq[BY_ID[id].kind] === id || BY_ID[id].base ? 1 : 0
    if ((save.inv[id] || 0) - keep < need[id]) return { error: '개수가 모자라요' }
  }
  for (const id in need) {
    save.inv[id] -= need[id]
    if (save.inv[id] <= 0) delete save.inv[id]
  }
  const it = pickOf(r + 1)
  const isNew = give(it.id)
  persist()
  return { item: { id: it.id, rarity: it.rarity, isNew } }
}

function buy(id) {
  const it = BY_ID[id]
  const price = it && ECON.shopPrice[it.rarity]
  if (!price || it.base) return { error: '팔지 않는 물건이에요' }
  if (save.coins < price) return { error: '코인이 모자라요' }
  save.coins -= price
  const isNew = give(id)
  persist()
  return { item: { id, rarity: it.rarity, isNew } }
}

function equip(kind, id) {
  if (id !== null) {
    const it = BY_ID[id]
    if (!it || it.kind !== kind || !save.inv[id]) return { error: '가지고 있지 않아요' }
  } else if (!(kind === 'pet' || kind === 'decor')) {
    return { error: '빼둘 수 없어요' }
  }
  save.eq[kind] = id
  persist()
  return { ok: true }
}

const get = () => save

// ── 오늘의 특가: 날짜로 정해지는 영웅/전설 1개, 하루 한 번만 살 수 있음 ──
function dayKey(d = new Date()) {
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`
}
function seeded(str) {
  let h = 2166136261
  for (const ch of str) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507)
    h = Math.imul(h ^ (h >>> 13), 3266489909)
    return ((h ^= h >>> 16) >>> 0) / 4294967296
  }
}
function special() {
  const key = dayKey()
  const rnd = seeded('dot-workshop:' + key)
  const r = rnd() < ECON.specialLegendChance ? 4 : 3
  const p = pool(r)
  const it = p[Math.floor(rnd() * p.length)]
  const now = new Date()
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1)
  return { id: it.id, rarity: r, price: ECON.specialPrice[r], bought: save.specialDay === key, endsAt: next.getTime() }
}
function buySpecial() {
  const sp = special()
  if (sp.bought) return { error: '오늘은 이미 샀어요' }
  if (save.coins < sp.price) return { error: '코인이 모자라요' }
  save.coins -= sp.price
  save.specialDay = dayKey()
  const isNew = give(sp.id)
  persist()
  return { item: { id: sp.id, rarity: sp.rarity, isNew } }
}

module.exports = { get, work, pull, synth, buy, equip, flushNow, special, buySpecial }
