// 바탕화면 위젯 장면 (배경 없음). SCENE.build(장착) → { working, idle: {동작: svg} }
// 일하는 모습 4가지:
//   carry  상자 나르기: 상자 3개가 벨트를 돌고, 왼쪽 끝에서 톡 떨어지면 클로드가 들어서 다시 얹는다
//   papers 서류 제출: 써서 분쇄기에 넣으면 갈린 종이가 관을 타고 책상으로 돌아온다
//   water  물 길어 나르기: 탱크를 채우면 수도꼭지로 새서 관을 타고 우물로 돌아간다
//   boulder 바위 밀기: 언덕 꼭대기까지 밀면 굴러 내려와 깔린다
// 놀 때: renderer.js가 동작(메롱·손가락질·두드리기·하품·졸기·만세)을 골라 보여 준다.
;(function () {
  const S = window.SPRITES
  const A = window.ART
  const I = window.ITEMS

  const BASE = {
    b: '#C88860', B: '#905840', K: '#111111', p: '#E86888', y: '#F8C868', w: '#F4F4F4',
    G: '#6E757E', h: '#C9CED4', d: '#D9D2C5', L: '#5CE07A', Y: '#FFE27A', P: '#F4F1E8', Q: '#B9B3A6',
  }

  const GEAR = ['....G....', '.G.GGG.G.', '..GGGGG..', '.GGG.GGG.', 'GGG.h.GGG', '.GGG.GGG.', '..GGGGG..', '.G.GGG.G.', '....G....']
  const DUST = ['d...d', '.d.d.', 'd...d']
  const SPARK = ['..y..', 'y.y.y', '..y..']
  const TWINKLE = ['.Y.', 'YYY', '.Y.']
  const PAPER = ['PPPP', 'PQQP', 'PPPP', 'PQQP', 'PPPP']
  const BASIC_BOX = S.CARRY[1].slice(0, 10)

  // 들고 걷는 그림에서 원래 상자를 지운 것 (상자는 따로 그려서 모양을 바꿀 수 있게)
  const CARRY_BARE = S.CARRY.map(fr => fr.map((row, i) => (i <= 10 ? row.replace(/[bB]/g, '.') : row)))

  function pixels(grid, x, y, pal) {
    let out = ''
    grid.forEach((row, dy) => {
      let start = -1
      let color = ''
      for (let dx = 0; dx <= row.length; dx++) {
        const ch = row[dx]
        const c = (ch && ch !== '.' && pal[ch]) || ''
        if (c !== color) {
          if (color) out += `<rect x="${x + start}" y="${y + dy}" width="${dx - start}" height="1" fill="${color}"/>`
          start = dx
          color = c
        }
      }
    })
    return out
  }

  const W = 144
  const H = 40
  const GROUND = 39
  const BELT_TOP = 19
  const BELT_L = 26
  const BELT_R = 118
  const DROP_X = 3
  const DECOR_X = W - 1 // 오른쪽 끝에서 왼쪽으로

  const CSS = `
    .fb{opacity:0;animation-timing-function:steps(1);animation-iteration-count:infinite}
    @keyframes fb4{0%{opacity:1}25%{opacity:0}100%{opacity:0}}
    @keyframes fb2{0%{opacity:1}50%{opacity:0}100%{opacity:0}}
    .spin{transform-box:fill-box;transform-origin:center;animation:spin 1.2s steps(8) infinite}
    @keyframes spin{to{transform:rotate(-360deg)}}
    .flow{animation:flow .5s linear infinite}
    @keyframes flow{to{stroke-dashoffset:5}}
    .lamp{animation:lamp 1s steps(1) infinite}
    @keyframes lamp{50%{opacity:.25}}
    .rainbow{animation:rb 3s linear infinite}
    @keyframes rb{to{filter:hue-rotate(360deg)}}
    .tw{animation:tw 1.6s steps(1) infinite}
    @keyframes tw{0%{opacity:1}30%{opacity:0}60%{opacity:1}80%{opacity:0}}
    .bob{animation:bob .8s steps(1) infinite}
    @keyframes bob{50%{transform:translate(0,-1px)}}
  `

  function flipbook(frames, x, dur, pal, groundY = GROUND) {
    const n = frames.length
    const q = dur / n
    const kf = n === 4 ? 'fb4' : 'fb2'
    if (n === 1) return pixels(frames[0], x, groundY - frames[0].length, pal)
    return frames
      .map((fr, i) => {
        const delay = -((n - i) % n) * q
        return `<g class="fb" style="animation-name:${kf};animation-duration:${dur}s;animation-delay:${delay.toFixed(2)}s">${pixels(fr, x, groundY - fr.length, pal)}</g>`
      })
      .join('')
  }

  function setup(eq) {
    const colorKey = (eq.color || 'color.orange').split('.')[1]
    const body = { ...BASE, ...(I.COLORS[colorKey] || I.COLORS.orange) }
    const belt = I.BELTS[(eq.belt || 'belt.basic').split('.')[1]] || I.BELTS.basic
    const boxIt = I.BY_ID[eq.box]
    const box =
      boxIt && boxIt.art !== undefined
        ? { rows: A.boxes.items[boxIt.art], pal: { ...A.boxes.pal } }
        : { rows: BASIC_BOX, pal: BASE }
    const petIt = eq.pet && I.BY_ID[eq.pet]
    const pet = petIt ? { rows: A.pets.items[petIt.art], pal: A.pets.pal } : null
    const decIt = eq.decor && I.BY_ID[eq.decor]
    const decor = decIt ? { rows: A.decor.items[decIt.art], pal: A.decor.pal } : null
    const mode = (eq.mode || 'mode.carry').split('.')[1]
    const modePal = { ...body, ...A.modes.pal }
    return { body, belt, box, pet, decor, mode, modePal, rainbow: colorKey === 'rainbow', gold: colorKey === 'gold' }
  }

  // 클로드 묶음: 무지개면 색이 돌고, 황금이면 반짝이가 붙는다
  function skin(c, inner, sparkleAt) {
    let s = `<g class="${c.rainbow ? 'rainbow' : ''}">${inner}</g>`
    if (c.gold && sparkleAt) {
      const [x, y] = sparkleAt
      s += `<g class="tw">${pixels(TWINKLE, x - 3, y, BASE)}</g>`
      s += `<g class="tw" style="animation-delay:-.8s">${pixels(TWINKLE, x + 18, y + 8, BASE)}</g>`
    }
    return s
  }

  function svg(inner, style, alt) {
    return (
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W * 2}" height="${H * 2}" shape-rendering="crispEdges" role="img" aria-label="${alt}">` +
      `<style>${CSS}${style}</style>${inner}</svg>`
    )
  }

  function floor() {
    return `<rect x="1" y="${GROUND}" width="${W - 2}" height="1" fill="#3A3F45" opacity=".5"/>`
  }

  function decorSvg(c) {
    if (!c.decor) return ''
    const r = c.decor.rows
    return pixels(r, DECOR_X - r[0].length, GROUND - r.length, c.decor.pal)
  }

  // 펫: 일할 땐 바닥을 왔다 갔다, 놀 땐 제자리에서 통통
  function petSvg(c, moving, x0 = 34, x1 = 96) {
    if (!c.pet) return ''
    const r = c.pet.rows
    const art = pixels(r, 0, GROUND - r.length, c.pet.pal)
    const wdt = r[0].length
    if (!moving) return `<g style="transform:translate(${x0}px,0)"><g class="bob">${art}</g></g>`
    const pn = 'petw' + uid++
    return (
      `<style>@keyframes ${pn}{0%{transform:translate(${x0}px,0)}48%{transform:translate(${x1}px,0)}50%{transform:translate(${x1 + wdt}px,0) scale(-1,1)}98%{transform:translate(${x0 + wdt}px,0) scale(-1,1)}100%{transform:translate(${x0}px,0)}}</style>` +
      `<g style="animation:${pn} 9s linear infinite"><g class="bob" style="animation-duration:.4s">${art}</g></g>`
    )
  }

  function beltSvg(c, moving) {
    const y = BELT_TOP
    const len = BELT_R - BELT_L
    const b = c.belt
    let s = ''
    for (const lx of [BELT_L + 2, BELT_L + Math.floor(len / 2), BELT_R - 4]) {
      s += `<rect x="${lx}" y="${y + 6}" width="2" height="${GROUND - y - 6}" fill="${b.leg}"/>`
    }
    s += `<rect x="${BELT_L}" y="${y}" width="${len}" height="1" fill="${b.edge}"/>`
    s += `<rect x="${BELT_L}" y="${y + 1}" width="${len}" height="4" fill="${b.band}"/>`
    s += `<line class="${moving ? 'flow' : ''}" x1="${BELT_L}" y1="${y + 1.5}" x2="${BELT_R}" y2="${y + 1.5}" stroke="${b.dash}" stroke-width="1" stroke-dasharray="2 3"/>`
    s += `<rect x="${BELT_L}" y="${y + 5}" width="${len}" height="1" fill="${b.edge}"/>`
    s += `<g class="${moving ? 'spin' : ''}">${pixels(GEAR, BELT_L - 4, y - 1, BASE)}</g>`
    s += `<g class="${moving ? 'spin' : ''}">${pixels(GEAR, BELT_R - 5, y - 1, BASE)}</g>`
    s += `<rect x="${BELT_R - 3}" y="${y - 6}" width="1" height="4" fill="${b.leg}"/>`
    s += `<rect class="${moving ? 'lamp' : ''}" x="${BELT_R - 4}" y="${y - 8}" width="3" height="2" fill="${moving ? BASE.L : '#E5534B'}"/>`
    return s
  }

  // ── 상자 나르기 ──
  function carryWorking(c) {
    const TRIP = 5
    const LOOP = TRIP * 3
    const bw = c.box.rows[0].length
    const bh = c.box.rows.length
    const onBelt = BELT_TOP - bh
    const floorY = GROUND - bh
    const rightX = BELT_R - bw - 4
    const from = 1
    const to = rightX - 1
    const t = (x, flip) => (flip ? `translate(${x + 20}px,0) scale(-1,1)` : `translate(${x}px,0)`)
    const at = (x, y) => `transform:translate(${x}px,${y}px)`
    const style = `
      .carry{animation:carry ${TRIP}s linear infinite}
      .back{opacity:0;animation:back ${TRIP}s linear infinite}
      .box{opacity:0;animation:box ${LOOP}s linear infinite}
      .dust{opacity:0;animation:dust ${LOOP}s steps(1) infinite}
      .spark{opacity:0;animation:spark ${TRIP}s steps(1) infinite}
      @keyframes carry{0%{transform:${t(from)};opacity:1}45%{transform:${t(to)};opacity:1}46.5%,100%{transform:${t(to)};opacity:0}}
      @keyframes back{0%,46.4%{transform:${t(to, true)};opacity:0}46.5%{transform:${t(to, true)};opacity:1}97%{transform:${t(from, true)};opacity:1}99.9%,100%{transform:${t(from, true)};opacity:0}}
      @keyframes box{0%,15.4%{${at(rightX, onBelt)};opacity:0}15.5%{${at(rightX, onBelt)};opacity:1}66%{${at(BELT_L - 2, onBelt)};opacity:1}68%{${at((BELT_L + DROP_X) / 2, onBelt + 4)};opacity:1}70%{${at(DROP_X, floorY)};opacity:1}71.5%{${at(DROP_X, floorY - 2)};opacity:1}73%,99.9%{${at(DROP_X, floorY)};opacity:1}100%{${at(DROP_X, floorY)};opacity:0}}
      @keyframes dust{0%,69.9%{opacity:0}70%{opacity:1}72%{opacity:.6}74%,100%{opacity:0}}
      @keyframes spark{0%,44.9%{opacity:0}45%{opacity:1}52%,100%{opacity:0}}
    `
    const boxArt = pixels(c.box.rows, 0, 0, c.box.pal)
    // 머리 위 상자: 원래 상자 아랫줄(10번째 줄) 높이에 맞춤
    const headBoxY = GROUND - S.CARRY[0].length + 10 - bh
    let inner = floor() + decorSvg(c) + beltSvg(c, true)
    for (let i = 0; i < 3; i++) {
      const delay = `animation-delay:${-i * TRIP}s`
      inner += `<g class="box" style="${delay}">${boxArt}</g>`
      inner += `<g class="dust" style="${delay}">${pixels(DUST, DROP_X + 7, GROUND - 3, BASE)}</g>`
    }
    inner += `<g class="spark">${pixels(SPARK, rightX + 7, onBelt - 5, BASE)}</g>`
    inner += petSvg(c, true)
    const carrying = skin(c, flipbook(CARRY_BARE, 0, 0.6, c.body), [0, GROUND - 24]) + pixels(c.box.rows, 1, headBoxY, c.box.pal)
    inner += `<g class="carry">${carrying}</g>`
    inner += `<g class="back">${skin(c, flipbook(S.WALK, 0, 0.5, c.body), [0, GROUND - 20])}</g>`
    return svg(inner, style, '클로드가 상자를 옮기는 중')
  }

  // 키프레임 도우미: [[퍼센트, transform, 투명도], ...]
  function kf(name, steps) {
    return `@keyframes ${name}{${steps.map(([p, t, o]) => `${p}%{transform:${t};opacity:${o === undefined ? 1 : o}}`).join('')}}`
  }
  const tr = (x, y = 0) => `translate(${x}px,${y}px)`
  const trf = x => `translate(${x + 20}px,0) scale(-1,1)` // 왼쪽 보기

  // 어질어질 별 (머리 위에서 깜빡)
  function dizzy(x, y, cls) {
    return `<g class="${cls}">` +
      `<g class="tw">${pixels(TWINKLE, x, y, BASE)}</g>` +
      `<g class="tw" style="animation-delay:-.5s">${pixels(TWINKLE, x + 9, y - 3, BASE)}</g>` +
      `<g class="tw" style="animation-delay:-1s">${pixels(TWINKLE, x + 17, y + 1, BASE)}</g></g>`
  }

  // ── 공통 도우미: 보이기(딱 끊김)와 움직이기(부드럽게)를 따로 ──
  let uid = 0
  // spans: [[시작초, 끝초], ...] 동안만 보임
  function vis(L, spans, inner) {
    const n = 'v' + uid++
    const pts = []
    for (const [t0, t1] of spans) pts.push([t0, 1], [t1, 0])
    pts.sort((x, y) => x[0] - y[0])
    let k = pts[0][0] > 0 ? '0%{opacity:0}' : ''
    for (const [t, o] of pts) k += `${((t / L) * 100).toFixed(3)}%{opacity:${o}}`
    k += `100%{opacity:${pts[pts.length - 1][1]}}`
    return `<style>@keyframes ${n}{${k}}</style><g style="opacity:0;animation:${n} ${L}s steps(1) infinite">${inner}</g>`
  }
  // pts: [[초, x, y, 덧붙일 transform], ...] 사이를 부드럽게 이동
  function mov(L, pts, inner, extra = '') {
    const n = 'm' + uid++
    const k = pts.map(([t, x, y, more]) => `${((t / L) * 100).toFixed(3)}%{transform:translate(${x}px,${y}px)${more ? ' ' + more : ''}}`).join('')
    return `<style>@keyframes ${n}{${k}}</style><g style="animation:${n} ${L}s linear infinite;${extra}">${inner}</g>`
  }
  const facingLeft = (rows, pal) => `<g transform="translate(20,0) scale(-1,1)">${rows}</g>`
  const P = A.props
  const prop = (i, x, y) => pixels(P.items[i], x, y, P.pal)
  const propH = i => P.items[i].length
  const propW = i => P.items[i][0].length
  const headY = h => GROUND - S.CARRY[0].length + 10 - h // 머리 위 물건 윗줄

  // ── 서류 제출: 써서 내면 분쇄기가 갈아서 관으로 책상에 돌려보낸다 ──
  function papersWorking(c) {
    const L = 7
    const deskX = 2
    const shredX = 96
    const shredY = GROUND - propH(4)
    const typeX = deskX + propW(3) - 2
    const from = typeX
    const to = shredX - 22
    const paper = P.items[5]
    const ph = paper.length
    // 되돌아오는 관: 분쇄기 위 → 천장 → 책상 위
    const tubeTop = 3
    const tx1 = shredX + 8
    const tx0 = deskX + 9
    const deskTop = GROUND - propH(3)
    const tube = `M${tx1} ${shredY} V${tubeTop} H${tx0} V${deskTop - 4}`
    let inner = floor() + decorSvg(c)
    inner += `<path d="${tube}" fill="none" stroke="#4A5058" stroke-width="5" stroke-linejoin="round"/>`
    inner += `<path d="${tube}" fill="none" stroke="#8FA3B5" stroke-width="3" stroke-linejoin="round" opacity=".55"/>`
    inner += prop(3, deskX, deskTop)
    // 분쇄기 (갈 때 덜덜)
    inner += `<style>.shk{animation:shk ${L}s steps(1) infinite}@keyframes shk{0%,54%{transform:none}55%{transform:translate(1px,0)}57%{transform:translate(-1px,0)}59%{transform:translate(1px,0)}61%{transform:translate(-1px,0)}63%,100%{transform:none}}</style>`
    inner += `<g class="shk">${prop(4, shredX, shredY)}</g>`
    // 갈린 종이 조각이 아래로 팔랑
    for (let k = 0; k < 3; k++) {
      inner += vis(L, [[3.9 + k * 0.15, 4.8 + k * 0.15]], mov(L, [[0, shredX + 4 + k * 4, GROUND - 6], [3.9 + k * 0.15, shredX + 4 + k * 4, GROUND - 6], [4.8 + k * 0.15, shredX + 2 + k * 5, GROUND - 2], [L, shredX + 2 + k * 5, GROUND - 2]], '<rect width="1" height="3" fill="#F4F1E8"/>'))
    }
    // 관을 타고 돌아오는 종이 (작게)
    const mini = '<rect width="4" height="3" fill="#F4F1E8"/><rect x="1" y="1" width="2" height="1" fill="#B9B3A6"/>'
    inner += vis(L, [[4.4, 6.7]], mov(L, [[0, tx1 - 2, shredY - 2], [4.4, tx1 - 2, shredY - 2], [5.0, tx1 - 2, tubeTop - 1], [6.2, tx0 - 2, tubeTop - 1], [6.7, tx0 - 2, deskTop - 5], [L, tx0 - 2, deskTop - 5]], mini))
    inner += petSvg(c, true, 44, 70)
    // 클로드: 타자 → 들고 감 → 넣음 → 돌아옴
    const [t1, t2] = A.modes.items
    inner += vis(L, [[0, 1.4]], skin(c, flipbook([t1, t2], typeX - 6, 0.2, c.modePal), null))
    const carrying = skin(c, flipbook(CARRY_BARE, 0, 0.6, c.body), null) + pixels(paper, 6, headY(ph), P.pal)
    inner += vis(L, [[1.4, 3.6]], mov(L, [[0, from, 0], [1.4, from, 0], [3.6, to, 0], [L, to, 0]], carrying))
    inner += vis(L, [[3.6, 3.95]], pixels(S.WALK[0], to, GROUND - S.WALK[0].length, c.body) + mov(L, [[0, to + 6, headY(ph)], [3.6, to + 6, headY(ph)], [3.95, shredX + 4, shredY - ph + 2], [L, shredX + 4, shredY - ph + 2]], pixels(paper, 0, 0, P.pal)))
    inner += vis(L, [[3.95, 6.8]], mov(L, [[0, to, 0], [3.95, to, 0], [6.8, from, 0], [L, from, 0]], facingLeft(skin(c, flipbook(S.WALK, 0, 0.5, c.body), null))))
    inner += vis(L, [[6.8, 7]], pixels(S.WALK[0], from, GROUND - S.WALK[0].length, c.body))
    return svg(inner, '', '클로드가 서류를 써서 내는 중')
  }

  // ── 물 길어 나르기: 탱크를 채우면 수도꼭지로 새서 우물로 돌아간다 ──
  function waterWorking(c) {
    const L = 7
    const wellX = 1
    const tankX = 92
    const tankY = GROUND - propH(2)
    const from = wellX + propW(1) - 2
    const to = tankX - 21
    const bucket = P.items[0]
    const bh = bucket.length
    let inner = floor() + decorSvg(c)
    // 새는 물이 흘러가는 관: 탱크 꼭지 → 바닥 → 우물
    const fx = tankX + propW(2) - 2
    const fy = tankY + 13
    const pipe = `M${fx} ${fy} V${GROUND - 2} H${wellX + 10} V${GROUND - 8}`
    inner += `<path d="${pipe}" fill="none" stroke="#4A5058" stroke-width="3"/>`
    inner += `<path d="${pipe}" fill="none" stroke="#68B7F2" stroke-width="1" stroke-dasharray="2 3" class="flow2"/>`
    inner += `<style>.flow2{animation:flow2 .5s linear infinite}@keyframes flow2{to{stroke-dashoffset:5}}</style>`
    inner += prop(1, wellX, GROUND - propH(1))
    inner += prop(2, tankX, tankY)
    // 탱크 물 높이: 부으면 확 오르고 천천히 빠짐
    inner += `<style>.lvl{transform-box:fill-box;transform-origin:50% 100%;animation:lvl ${L}s linear infinite}@keyframes lvl{0%{transform:scaleY(.45)}${((3.5 / L) * 100).toFixed(2)}%{transform:scaleY(.3)}${((3.9 / L) * 100).toFixed(2)}%{transform:scaleY(1)}100%{transform:scaleY(.45)}}</style>`
    inner += `<rect class="lvl" x="${tankX + 3}" y="${tankY + 4}" width="${propW(2) - 9}" height="9" fill="#56A6EF" opacity=".85"/>`
    // 쏟아지는 물줄기
    for (let k = 0; k < 4; k++) {
      inner += vis(L, [[3.5 + k * 0.08, 3.95 + k * 0.08]], mov(L, [[0, tankX + 4 + k * 2, tankY - 6], [3.5 + k * 0.08, tankX + 4 + k * 2, tankY - 6], [3.95 + k * 0.08, tankX + 6 + k * 2, tankY + 3], [L, tankX + 6 + k * 2, tankY + 3]], '<rect width="1" height="2" fill="#68B7F2"/>'))
    }
    inner += petSvg(c, true, 40, 66)
    // 클로드: 퍼 올림 → 들고 감 → 부음 → 돌아옴
    const carrying = skin(c, flipbook(CARRY_BARE, 0, 0.6, c.body), null) + pixels(bucket, 4, headY(bh), P.pal)
    inner += vis(L, [[0, 0.8]], `<g class="bob">${pixels(S.WALK[0], from, GROUND - S.WALK[0].length, c.body)}${pixels(bucket, from + 4, GROUND - bh - 2, P.pal)}</g>`)
    inner += vis(L, [[0.8, 3.2]], mov(L, [[0, from, 0], [0.8, from, 0], [3.2, to, 0], [L, to, 0]], carrying))
    inner += vis(L, [[3.2, 3.9]], skin(c, pixels(CARRY_BARE[0], to, GROUND - CARRY_BARE[0].length, c.body), null) +
      `<g style="transform-box:fill-box;transform-origin:0 100%;transform:rotate(55deg)">${pixels(bucket, to + 14, headY(bh) - 2, P.pal)}</g>`)
    inner += vis(L, [[3.9, 6.8]], mov(L, [[0, to, 0], [3.9, to, 0], [6.8, from, 0], [L, from, 0]], facingLeft(skin(c, flipbook(S.WALK, 0, 0.5, c.body), null))))
    inner += vis(L, [[6.8, 7]], pixels(S.WALK[0], from, GROUND - S.WALK[0].length, c.body))
    return svg(inner, '', '클로드가 물을 길어 나르는 중')
  }

  // ── 바위 밀기: 언덕 꼭대기까지 밀면 데굴데굴 굴러 내려와 깔린다 ──
  const HILL = { x0: 34, x1: 92, x2: 104, x3: 124, top: 18 }
  const hillY = x => {
    const { x0, x1, x2, x3, top } = HILL
    if (x <= x0 || x >= x3) return 0
    if (x < x1) return -top * ((x - x0) / (x1 - x0))
    if (x <= x2) return -top
    return -top * (1 - (x - x2) / (x3 - x2))
  }
  function hillSvg() {
    const { x0, x1, x2, x3, top } = HILL
    const g = GROUND
    return `<path d="M${x0 - 4} ${g} L${x1} ${g - top} L${x2} ${g - top} L${x3 + 4} ${g} Z" fill="#7BB33B"/>` +
      `<path d="M${x0 - 4} ${g} L${x1} ${g - top} L${x2} ${g - top} L${x3 + 4} ${g}" fill="none" stroke="#3A6B22" stroke-width="1.5"/>` +
      `<path d="M${x0 + 6} ${g - 1} L${x1 - 2} ${g - top + 3}" stroke="#A2D03E" stroke-width="1" opacity=".7"/>`
  }
  function boulderWorking(c) {
    const L = 9
    const rock = P.items[6]
    const rw = rock[0].length
    const rh = rock.length
    const bx = x => [x, GROUND - rh + hillY(x + rw / 2)]
    const cx = x => [x, hillY(x + 10)]
    let inner = floor() + decorSvg(c) + hillSvg()
    inner += petSvg(c, true, 4, 24)
    // 클로드 위치(밀기: 바위 왼쪽에 붙어서)
    const push = []
    const rockPts = []
    const rot = []
    for (let i = 0; i <= 10; i++) {
      const t = (i / 10) * 5
      const rx = 22 + (HILL.x1 - 8 - 22) * (i / 10)
      rockPts.push([t, ...bx(rx)])
      rot.push([t, i * 40])
      push.push([t, ...cx(rx - 17)])
    }
    const topX = HILL.x1 - 8
    // 꼭대기에서 휘청 → 굴러 내려옴
    rockPts.push([5.4, ...bx(topX + 1)], [5.7, ...bx(topX - 1)])
    rot.push([5.4, 410], [5.7, 395])
    for (let i = 1; i <= 8; i++) {
      const rx = topX - (topX - 22) * (i / 8)
      rockPts.push([5.7 + i * 0.12, ...bx(rx)])
      rot.push([5.7 + i * 0.12, 395 - i * 70])
    }
    rockPts.push([L, ...bx(22)])
    rot.push([L, -165])
    const rn = 'r' + uid++
    const rk = rot.map(([t, a]) => `${((t / L) * 100).toFixed(3)}%{transform:rotate(${a}deg)}`).join('')
    inner += mov(L, push.concat([[L, ...cx(topX - 17)]]).map(([t, x, y]) => [t, x, y]),
      vis(L, [[0, 5.75]], skin(c, flipbook(S.WALK, 0, 0.6, c.body), null)))
    // 깔림 → 일어나서 다시 내려감
    const fallen = A.modes.items[6]
    const squashX = topX - 30
    inner += vis(L, [[5.75, 7.2]], `<g style="transform-box:fill-box;transform-origin:50% 100%;transform:translate(${squashX}px,${hillY(squashX + 13)}px) scaleY(.6)">${pixels(fallen, 0, GROUND - fallen.length, c.modePal)}</g>` + dizzy(squashX + 4, GROUND - 16 + hillY(squashX + 13), ''))
    inner += vis(L, [[7.2, 9]], mov(L, [[0, ...cx(squashX)], [7.2, ...cx(squashX)], [9, ...cx(5)]], facingLeft(skin(c, flipbook(S.WALK, 0, 0.45, c.body), null))))
    inner += mov(L, rockPts, `<style>@keyframes ${rn}{${rk}}</style><g style="transform-box:fill-box;transform-origin:center;animation:${rn} ${L}s linear infinite">${pixels(rock, 0, 0, P.pal)}</g>`)
    return svg(inner, '', '클로드가 바위를 미는 중')
  }

  // ── 노는 장면들 ──
  function idleScenes(c) {
    const IDLE = {
      tease: { frames: S.TEASE, dur: 2.4 },
      point: { frames: S.POINT, dur: 1.0 },
      knock: { frames: S.KNOCK, dur: 0.5 },
      yawn: { frames: S.YAWN, dur: 1.6 },
      sleep: { frames: S.SLEEP, dur: 2.4 },
      cheer: { frames: [A.modes.items[7]], dur: 1, pal: c.modePal },
    }
    const props =
      c.mode === 'carry' ? beltSvg(c, false)
        : c.mode === 'papers' ? prop(3, 2, GROUND - propH(3)) + prop(4, 96, GROUND - propH(4))
        : c.mode === 'water' ? prop(1, 1, GROUND - propH(1)) + prop(2, 92, GROUND - propH(2))
        : c.mode === 'boulder' ? hillSvg() + pixels(P.items[6], 20, GROUND - propH(6), P.pal) : ''
    const boxes =
      c.mode === 'carry'
        ? pixels(c.box.rows, BELT_L + 4, BELT_TOP - c.box.rows.length, c.box.pal) +
          pixels(c.box.rows, BELT_L + 30, BELT_TOP - c.box.rows.length, c.box.pal) +
          pixels(c.box.rows, DROP_X, GROUND - c.box.rows.length, c.box.pal)
        : ''
    const cx = 62
    const style = `
      .sway{animation:sway 2.4s steps(1) infinite}
      @keyframes sway{0%{transform:translate(0,0)}25%{transform:translate(0,-1px)}50%{transform:translate(1px,0)}75%{transform:translate(0,-1px)}}
      .hop{animation:hop .5s ease-in-out infinite}
      @keyframes hop{50%{transform:translate(0,-3px)}}
    `
    const out = {}
    for (const k in IDLE) {
      const g = IDLE[k]
      const wrap = k === 'tease' ? 'sway' : k === 'cheer' ? 'hop' : ''
      let inner = floor() + decorSvg(c) + props + boxes
      inner += petSvg(c, false, c.mode === 'boulder' ? 4 : 100)
      inner += `<g class="${wrap}">${skin(c, flipbook(g.frames, cx, g.dur, g.pal || c.body), [cx, GROUND - 24])}</g>`
      out[k] = svg(inner, style, '클로드가 노는 중')
    }
    return out
  }

  function build(eq) {
    const c = setup(eq || I.DEFAULT_EQUIP)
    const working =
      c.mode === 'papers' ? papersWorking(c) : c.mode === 'water' ? waterWorking(c) : c.mode === 'boulder' ? boulderWorking(c) : carryWorking(c)
    return { working, idle: idleScenes(c), mode: c.mode }
  }

  // 가게 창 아이콘용: 아이템 하나를 작은 SVG로
  function icon(id, size = 48) {
    const it = I.BY_ID[id]
    if (!it) return ''
    let inner = ''
    let w = 24
    let h = 24
    const fit = rows => {
      w = rows[0].length + 2
      h = rows.length + 2
    }
    if (it.kind === 'pet' || it.kind === 'decor' || it.kind === 'box') {
      const set = it.kind === 'pet' ? A.pets : it.kind === 'decor' ? A.decor : A.boxes
      const rows = it.art !== undefined ? set.items[it.art] : BASIC_BOX
      const pal = it.art !== undefined ? set.pal : BASE
      fit(rows)
      inner = pixels(rows, 1, 1, pal)
    } else if (it.kind === 'color') {
      const k = it.id.split('.')[1]
      const pal = { ...BASE, ...I.COLORS[k] }
      const rows = S.TEASE[0]
      fit(rows)
      inner = `<g class="${k === 'rainbow' ? 'rainbow' : ''}">${pixels(rows, 1, 1, pal)}</g>`
    } else if (it.kind === 'belt') {
      const b = I.BELTS[it.id.split('.')[1]]
      w = 30
      h = 12
      inner =
        `<rect x="2" y="3" width="26" height="1" fill="${b.edge}"/><rect x="2" y="4" width="26" height="4" fill="${b.band}"/>` +
        `<line x1="2" y1="4.5" x2="28" y2="4.5" stroke="${b.dash}" stroke-dasharray="2 3"/><rect x="2" y="8" width="26" height="1" fill="${b.edge}"/>` +
        pixels(GEAR.slice(2, 7).map(r => r.slice(2, 7)), 0, 3, BASE) + pixels(GEAR.slice(2, 7).map(r => r.slice(2, 7)), 25, 3, BASE)
    } else if (it.kind === 'mode') {
      const k = it.id.split('.')[1]
      const pal = { ...BASE, ...I.COLORS.orange, ...A.modes.pal }
      const rows = k === 'papers' ? A.modes.items[0] : k === 'water' ? A.props.items[1] : k === 'boulder' ? A.props.items[6] : S.CARRY[0]
      fit(rows)
      inner = pixels(rows, 1, 1, k === 'carry' ? { ...BASE, ...I.COLORS.orange } : k === 'water' || k === 'boulder' ? A.props.pal : pal)
    }
    const sc = Math.min(size / w, size / h)
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${Math.round(w * sc)}" height="${Math.round(h * sc)}" shape-rendering="crispEdges"><style>${CSS}</style>${inner}</svg>`
  }

  // 그림 묶음(ART[set])의 n번째를 SVG로 (가게 창 UI용)
  function art(set, n, size) {
    const rows = A[set].items[n]
    const w = rows[0].length
    const h = rows.length
    const sc = size / Math.max(w, h)
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${Math.round(w * sc)}" height="${Math.round(h * sc)}" shape-rendering="crispEdges">${pixels(rows, 0, 0, A[set].pal)}</svg>`
  }

  window.SCENE = { build, icon, art, W, H }
})()
