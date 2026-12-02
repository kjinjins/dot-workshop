;(function () {
  const I = window.ITEMS
  const api = window.shopApi
  const $ = id => document.getElementById(id)
  let save = null
  let tab = new URLSearchParams(location.search).get('tab') || 'gacha'

  const icon = (id, size) => window.SCENE.icon(id, size)
  const rar = r => I.RARITY[r]

  function info(it, extra) {
    if (!it) return
    const r = rar(it.rarity)
    $('info').innerHTML = `<b>${it.name}</b> <span style="color:${r.color}">${r.name}</span> · ${I.KINDS[it.kind]}${extra ? ' · ' + extra : ''}`
  }

  function card(id, opts = {}) {
    const it = I.BY_ID[id]
    const r = rar(it.rarity)
    const el = document.createElement('div')
    el.className = 'card' + (opts.cls ? ' ' + opts.cls : '')
    el.style.borderColor = r.color
    el.innerHTML = `${icon(id, 40)}<div class="nm">${it.name}</div>` +
      (opts.count ? `<div class="cnt">×${opts.count}</div>` : '') +
      (opts.tag ? `<div class="tag">${opts.tag}</div>` : '') +
      (opts.price ? `<div class="price">${coinIco(11)}${opts.price}</div>` : '')
    el.onclick = () => {
      info(it, opts.extra)
      opts.onClick && opts.onClick(el)
    }
    return el
  }

  function setTab(t) {
    tab = t
    for (const b of document.querySelectorAll('nav button')) b.classList.toggle('on', b.dataset.tab === t)
    for (const s of document.querySelectorAll('section')) s.classList.toggle('on', s.id === t)
    render()
  }

  // ── ChatGPT로 받은 UI 그림 붙이기 ──
  const ui = (n, size) => window.SCENE.art('ui', n, size)
  function paintUi() {
    for (const el of document.querySelectorAll('[data-ui]')) el.innerHTML = ui(+el.dataset.ui, +(el.dataset.size || 22))
    for (const el of document.querySelectorAll('[data-art]')) el.innerHTML = window.SCENE.art(el.dataset.art, 0, +el.dataset.size)
    // 나무 판 버튼 배경
    const plate = 'data:image/svg+xml;utf8,' + encodeURIComponent(ui(7, 80).replace('<svg ', '<svg preserveAspectRatio="none" '))
    for (const b of document.querySelectorAll('.btn.wood')) b.style.backgroundImage = `url("${plate}")`
  }
  const coinIco = size => `<span style="display:inline-flex">${ui(1, size)}</span>`

  // ── 뽑기 ──
  function drawDome() {}

  async function doPull(n) {
    $('gmsg').textContent = ''
    const m = $('machine')
    m.classList.remove('shake')
    void m.offsetWidth
    m.classList.add('shake')
    const res = await api.pull(n)
    if (res.error) {
      $('gmsg').textContent = res.error
      m.classList.remove('shake')
      return
    }
    await new Promise(r => setTimeout(r, 650))
    m.classList.remove('shake')
    const cap = $('capsule')
    cap.className = 'capsule'
    cap.innerHTML = ui(5, 44)
    void cap.offsetWidth
    cap.classList.add('drop')
    await new Promise(r => setTimeout(r, 900))
    cap.innerHTML = ui(6, 56)
    cap.className = 'capsule open'
    await new Promise(r => setTimeout(r, 450))
    cap.className = 'capsule'
    const g = $('gres')
    g.innerHTML = ''
    res.items.forEach((x, i) => {
      const el = card(x.id, { tag: x.isNew ? 'NEW' : '', cls: x.rarity >= 3 ? 'r' + x.rarity : '' })
      el.style.animationDelay = i * 0.12 + 's'
      g.appendChild(el)
    })
    const best = Math.max(...res.items.map(x => x.rarity))
    if (best >= 3) $('gmsg').innerHTML = `<span style="color:${rar(best).color}">${rar(best).name} 등장!</span>`
    setTimeout(() => g.scrollIntoView({ behavior: 'smooth', block: 'end' }), 150)
  }

  // ── 합성 ──
  let picks = []
  function synthRender() {
    const slots = document.querySelectorAll('.forge .slotc[data-i]')
    slots.forEach((s, i) => {
      s.innerHTML = picks[i] ? icon(picks[i], 44) : ''
      s.style.borderColor = picks[i] ? rar(I.BY_ID[picks[i]].rarity).color : ''
      s.onclick = () => {
        picks.splice(i, 1)
        synthRender()
      }
    })
    const r = picks[0] && I.BY_ID[picks[0]].rarity
    $('sout').innerHTML = r && r < 4
      ? `<span style="font-size:11px;line-height:1.3;text-align:center"><b style="color:${rar(r).color}">${rar(r).name}</b><br>또는<br><b style="color:${rar(r + 1).color}">${rar(r + 1).name} ${I.ECON.synthUp[r]}%</b></span>`
      : '?'
    $('sout').onclick = () => {
      if (r && r < 4) $('info').innerHTML = `<b>합성</b> · ${rar(r).name} 3개 → ${rar(r).name} ${100 - I.ECON.synthUp[r]}% / ${rar(r + 1).name} ${I.ECON.synthUp[r]}%`
    }
    $('dosynth').disabled = picks.length !== 3
    const g = $('sgrid')
    g.innerHTML = ''
    const used = {}
    for (const id of picks) used[id] = (used[id] || 0) + 1
    const own = I.LIST.filter(it => !it.base && save.inv[it.id])
    if (!own.length) g.innerHTML = '<div style="color:var(--muted);font-size:13px">합성할 아이템이 없어요</div>'
    for (const it of own) {
      const keep = save.eq[it.kind] === it.id ? 1 : 0
      const left = save.inv[it.id] - keep - (used[it.id] || 0)
      const okRarity = !picks.length || I.BY_ID[picks[0]].rarity === it.rarity
      const can = left > 0 && okRarity && it.rarity < 4 && picks.length < 3
      g.appendChild(card(it.id, {
        count: save.inv[it.id],
        cls: can ? '' : 'dim',
        extra: keep ? '장착 중인 1개는 빼고 써요' : '',
        onClick: () => {
          if (!can) return
          picks.push(it.id)
          synthRender()
        },
      }))
    }
  }

  async function doSynth() {
    $('smsg').textContent = ''
    const res = await api.synth(picks)
    if (res.error) {
      $('smsg').textContent = res.error
      return
    }
    picks = []
    const out = $('sout')
    out.innerHTML = icon(res.item.id, 44)
    out.style.borderColor = rar(res.item.rarity).color
    out.classList.remove('burst')
    void out.offsetWidth
    out.classList.add('burst')
    info(I.BY_ID[res.item.id], (res.up ? '등급 업! ' : '') + (res.item.isNew ? 'NEW' : ''))
    setTimeout(synthRender, 1200)
  }

  // ── 가방 ──
  let kind = 'mode'
  function bagRender() {
    const chips = $('kinds')
    chips.innerHTML = ''
    for (const k in I.KINDS) {
      const c = document.createElement('div')
      c.className = 'chip' + (k === kind ? ' on' : '')
      c.textContent = I.KINDS[k]
      c.onclick = () => {
        kind = k
        bagRender()
      }
      chips.appendChild(c)
    }
    const g = $('bgrid')
    g.innerHTML = ''
    if (kind === 'pet' || kind === 'decor') {
      const none = document.createElement('div')
      none.className = 'card' + (save.eq[kind] ? '' : ' eq')
      none.innerHTML = '<div style="font-size:22px;color:var(--muted)">×</div><div class="nm">빼기</div>'
      none.onclick = async () => {
        await api.equip(kind, null)
      }
      g.appendChild(none)
    }
    const own = I.LIST.filter(it => it.kind === kind && save.inv[it.id])
    for (const it of own) {
      g.appendChild(card(it.id, {
        count: save.inv[it.id] > 1 ? save.inv[it.id] : 0,
        cls: save.eq[kind] === it.id ? 'eq' : '',
        extra: save.eq[kind] === it.id ? '장착 중' : '누르면 장착',
        onClick: async () => {
          await api.equip(kind, it.id)
        },
      }))
    }
    const total = I.LIST.filter(it => it.kind === kind).length
    const p = document.createElement('div')
    p.style.cssText = 'grid-column:1/-1;font-size:12px;color:var(--muted)'
    p.textContent = `${own.length} / ${total} 모음`
    g.appendChild(p)
  }

  // ── 오늘의 상점: 날마다 4칸, 칸마다 하루 한 번 ──
  async function shopRender() {
    const { endsAt, offers } = await api.offers()
    const mins = Math.max(0, Math.ceil((endsAt - Date.now()) / 60000))
    $('shtimer').textContent = (mins >= 60 ? `${Math.floor(mins / 60)}시간 ${mins % 60}분` : `${mins}분`) + ' 뒤 새 상품'
    $('shtimer').onclick = () => { $('info').innerHTML = '<b>오늘의 상점</b> · 날마다 자정에 4칸이 새로 바뀌어요. 칸마다 하루 한 번 살 수 있어요' }
    const box = $('offers')
    box.innerHTML = ''
    offers.forEach((o, i) => {
      const it = I.BY_ID[o.id]
      const r = rar(o.rarity)
      const el = document.createElement('div')
      el.className = `offer or${o.rarity}` + (o.bought ? ' sold' : '')
      el.style.borderColor = r.color
      el.innerHTML = `<div class="ofi">${icon(o.id, 56)}</div><div class="ofn" style="color:${r.color}">${it.name}</div>` +
        `<div class="ofr">${r.name} · ${I.KINDS[it.kind]}${save.inv[o.id] ? ' · ' + save.inv[o.id] + '개 있음' : ''}</div>` +
        `<button class="btn wood" ${o.bought ? 'disabled' : ''}>${o.bought ? '구매 완료' : `<span class="price">${coinIco(13)}${o.price.toLocaleString()}</span>`}</button>` +
        (o.bought ? '<div class="soldtag">구매 완료</div>' : '')
      el.querySelector('.ofi').onclick = () => info(it, save.inv[o.id] ? `${save.inv[o.id]}개 있음` : '아직 없음')
      el.querySelector('button').onclick = async () => {
        $('shmsg').textContent = ''
        const res = await api.buyOffer(i)
        if (res.error) $('shmsg').textContent = res.error
        else $('shmsg').innerHTML = `<span style="color:#7be495">${it.name} 구매!</span>`
        shopRender()
      }
      box.appendChild(el)
    })
    paintUi()
  }

  function render() {
    if (!save) return
    $('coins').textContent = save.coins.toLocaleString()
    const have = I.LIST.filter(it => save.inv[it.id]).length
    $('collect').textContent = `도감 ${have}/${I.LIST.length}`
    if (tab === 'synth') synthRender()
    if (tab === 'bag') bagRender()
    if (tab === 'shop') shopRender()
  }

  for (const b of document.querySelectorAll('nav button')) b.onclick = () => setTab(b.dataset.tab)
  $('pull1').onclick = () => doPull(1)
  $('pull10').onclick = () => doPull(10)
  document.querySelector('[data-coin]').innerHTML = coinIco(13) + I.ECON.pull1
  document.querySelector('[data-coin10]').innerHTML = coinIco(13) + I.ECON.pull10
  $('rates').onclick = () => {
    const r = I.ECON.rates
    $('info').innerHTML = [1, 2, 3, 4].map(k => `<span style="color:${rar(k).color}">${rar(k).name} ${r[k]}%</span>`).join(' · ') + ` · 10회는 희귀 이상 1개 보장 · ${I.ECON.pityLegend}회 안에 전설 보장`
  }
  $('coinbox').onclick = () => {
    $('info').innerHTML = `<b>코인</b> · 클로드가 ${I.ECON.secondsPerCoin}초 일할 때마다 1개`
  }
  $('collect').onclick = () => {
    $('info').innerHTML = '<b>도감</b> · 모은 종류 / 전체 종류'
  }
  $('dosynth').onclick = doSynth
  paintUi()

  api.onSave(s => {
    save = s
    render()
  })
  api.onTab(t => setTab(t))
  api.get().then(s => {
    save = s
    setTab(tab)
  })
})()
