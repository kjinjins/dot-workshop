;(function () {
  const C = 2 * Math.PI * 16
  const NAMES = { five_hour: '5시간 사용량', seven_day: '주간 사용량' }
  let state = { working: false, limits: [], sessions: 0 }
  let SC = window.SCENE.build(null)
  let shown = null

  const sceneEl = document.getElementById('scene')
  const bubble = document.getElementById('bubble')

  function color(p) {
    if (p >= 80) return '#E5534B'
    if (p >= 50) return '#E8A33A'
    return '#5CC27A'
  }

  function until(resetsAt) {
    if (!resetsAt) return ''
    const ms = Date.parse(resetsAt) - Date.now()
    if (!Number.isFinite(ms)) return ''
    if (ms <= 0) return '곧 초기화'
    const min = Math.ceil(ms / 60000)
    const d = Math.floor(min / 1440)
    const h = Math.floor((min % 1440) / 60)
    const m = min % 60
    const txt = d > 0 ? `${d}일 ${h}시간` : h > 0 ? `${h}시간 ${m}분` : `${m}분`
    return `${txt} 뒤 초기화`
  }

  // 놀 때 동작 순서: 처음엔 메롱, 그다음 조르기 동작을 돌아가며, 오래 놀면 졸기
  const LINES = {
    tease: ['메롱~', '나 논다~'],
    point: ['놀고 있어?', '일 안 줘?'],
    knock: ['똑똑!', '일 줘!'],
    yawn: ['하암…', '심심해…'],
    sleep: ['zzZ'],
    cheer: ['끝!'],
  }
  const ROTATION = ['point', 'knock', 'yawn', 'tease', 'point', 'knock']
  let idleSince = 0
  let idleStep = 0
  let idleKind = ''
  let idleTimer = 0
  let talkTimer = 0
  const pick = a => a[Math.floor(Math.random() * a.length)]

  function show(kind) {
    sceneEl.innerHTML = SC.idle[kind]
    sceneEl.dataset.key = 'idle-' + kind
    sceneEl.classList.toggle('shake', kind === 'knock')
    idleKind = kind
    if (shown === null) talk(pick(LINES[kind]))
  }

  function nextIdle() {
    const longIdle = Date.now() - idleSince > 10 * 60 * 1000
    const kind = longIdle && Math.random() < 0.7 ? 'sleep' : ROTATION[idleStep++ % ROTATION.length]
    show(kind)
    idleTimer = setTimeout(nextIdle, kind === 'sleep' ? 20000 : 7000)
  }

  const WORK_LINES = {
    carry: ['영차!', '으쌰!', '하나 더!'],
    tower: ['높이높이!', '조심조심…', '으악 무너진다!'],
    ball: ['뻥!', '골인?', '아야!'],
    plane: ['슝~', '멀리 가라!', '왜 나한테 와!'],
  }
  function workTalk() {
    if (state.working && shown === null && Math.random() < 0.5) talk(pick(WORK_LINES[SC.mode] || WORK_LINES.carry))
    talkTimer = setTimeout(workTalk, 12000)
  }

  function drawScene() {
    const key = state.working ? 'working' : 'idle'
    const was = sceneEl.dataset.key || ''
    if (key === 'working' && was !== 'working') {
      clearTimeout(idleTimer)
      sceneEl.innerHTML = SC.working
      sceneEl.dataset.key = 'working'
      sceneEl.classList.remove('shake')
      if (was) talk('일이다!')
    } else if (key === 'idle' && !was.startsWith('idle')) {
      idleSince = Date.now()
      idleStep = 0
      clearTimeout(idleTimer)
      if (was === 'working') {
        show('cheer')
        talk('끝!')
        idleTimer = setTimeout(() => {
          show('tease')
          idleTimer = setTimeout(nextIdle, 7000)
        }, 3000)
      } else {
        show('tease')
        idleTimer = setTimeout(nextIdle, 7000)
      }
    }
  }

  function drawRings() {
    for (const el of document.querySelectorAll('.ring')) {
      const lim = state.limits.find(l => l.kind === el.dataset.kind)
      const bar = el.querySelector('.bar')
      const num = el.querySelector('.num')
      bar.setAttribute('stroke-dasharray', String(C))
      if (!lim) {
        bar.setAttribute('stroke-dashoffset', String(C))
        num.textContent = '--'
        continue
      }
      const p = Math.max(0, Math.min(100, lim.percentUsed))
      bar.setAttribute('stroke-dashoffset', String(C * (1 - p / 100)))
      bar.setAttribute('stroke', color(p))
      num.textContent = `${Math.round(p)}%`
    }
  }

  // 말풍선은 쓰지 않음 (그림만으로 보여 줌)
  function talk() {}

  let hideTimer = 0
  function say(text) {
    shown = 'info'
    bubble.textContent = text
    bubble.classList.add('show')
    clearTimeout(hideTimer)
    hideTimer = setTimeout(() => {
      bubble.classList.remove('show')
      shown = null
    }, 4000)
  }

  function explain(what) {
    if (what === 'scene') {
      say(state.working ? '클로드가 일하는 중' : '할 일 없음 · 노는 중')
      return
    }
    const lim = state.limits.find(l => l.kind === what)
    if (!lim) {
      say(`${NAMES[what]} · 아직 정보 없음`)
      return
    }
    const left = until(lim.resetsAt)
    say(`${NAMES[what]} ${Math.round(lim.percentUsed)}%${left ? ' · ' + left : ''}`)
  }

  // 끌어서 옮기기 + 그냥 누르면 설명
  let drag = null
  window.addEventListener('mousedown', e => {
    if (e.button !== 0) return
    drag = { x: e.screenX, y: e.screenY, moved: false, target: e.target }
    window.widget.dragStart()
  })
  window.addEventListener('mousemove', e => {
    if (!drag) return
    const dx = e.screenX - drag.x
    const dy = e.screenY - drag.y
    if (!drag.moved && Math.abs(dx) + Math.abs(dy) < 4) return
    drag.moved = true
    window.widget.dragMove(dx, dy)
  })
  window.addEventListener('mouseup', () => {
    if (!drag) return
    const d = drag
    drag = null
    if (d.moved) {
      window.widget.dragEnd()
      return
    }
    const ring = d.target.closest && d.target.closest('.ring')
    if (ring) explain(ring.dataset.kind)
    else if (d.target.closest && d.target.closest('#scene')) explain('scene')
  })
  window.addEventListener('contextmenu', e => {
    e.preventDefault()
    window.widget.menu()
  })

  // 꾸미기가 바뀌면 장면을 다시 만든다
  window.widget.onEquip(eq => {
    SC = window.SCENE.build(eq)
    const key = sceneEl.dataset.key || ''
    if (key === 'working') sceneEl.innerHTML = SC.working
    else if (key.startsWith('idle-')) sceneEl.innerHTML = SC.idle[key.slice(5)] || SC.idle.tease
  })

  // 코인을 벌면 +1 이 살짝 떠올랐다 사라짐
  const coinsEl = document.getElementById('coins')
  window.widget.onCoin(n => {
    const el = document.createElement('div')
    el.className = 'coin'
    el.innerHTML = '<i></i>+' + n
    el.style.left = 60 + Math.random() * 120 + 'px'
    coinsEl.appendChild(el)
    setTimeout(() => el.remove(), 1600)
  })

  window.widget.onState(s => {
    state = s
    drawScene()
    drawRings()
  })

  drawScene()
  drawRings()
  setInterval(drawRings, 30000)
  workTalk()
})()
