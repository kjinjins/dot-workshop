// ChatGPT 그림을 칸 글자로 옮긴 데이터(art-dump.txt) → art.js
// 사용: node build-art.js <art-dump.txt>
const fs = require('fs')
const src = fs.readFileSync(process.argv[2], 'utf8')
const out = {}
for (const block of src.split('@@').filter(Boolean)) {
  const [name, palStr, ...items] = block.trim().split('|')
  const pal = {}
  palStr.split(',').forEach((hex, i) => (pal['abcdefghijklmnopqrstuvwxyz'[i]] = hex))
  out[name] = {
    pal,
    items: items.map(it => {
      const rows = it.split('/')
      const w = Math.max(...rows.map(r => r.length))
      return rows.map(r => r.padEnd(w, '.'))
    }),
  }
}

// 상자: 벨트에 맞게 가로 19칸으로 줄이기(가장 가까운 칸 고르기)
out.boxes.items = out.boxes.items.map(rows => {
  const w = rows[0].length
  const h = rows.length
  const s = 19 / w
  const nw = 19
  const nh = Math.max(8, Math.round(h * s))
  const res = []
  for (let y = 0; y < nh; y++) {
    let row = ''
    for (let x = 0; x < nw; x++) row += rows[Math.min(h - 1, Math.floor((y + 0.5) / s))][Math.min(w - 1, Math.floor((x + 0.5) / s))]
    res.push(row)
  }
  return res
})

// 소품: 옆 칸 조각이 섞인 서류(5)·바위(6)는 잘라 냄
if (out.props) {
  out.props.items[5] = out.props.items[5].map(r => r.slice(0, 10))
  out.props.items[6] = out.props.items[6].map(r => r.slice(0, 15))
  out.props.items[6] = out.props.items[6].filter(r => /[^.]/.test(r))
}

// 일하는 모습: 몸 색이 바뀌도록 몸 칸을 O/o/D/K/p 로, 나머지는 숫자 칸으로
const BODY = { a: 'O', m: 'o', n: 'o', h: 'o', c: 'D', b: 'D', e: 'D', f: 'K', j: 'p' }
const modePal = {}
let next = 1
const rename = {}
for (const ch of Object.keys(out.modes.pal)) {
  if (BODY[ch]) continue
  const key = String(next++)
  rename[ch] = key
  modePal[key] = out.modes.pal[ch]
}
out.modes.items = out.modes.items.map(rows => rows.map(r => r.replace(/[a-z]/g, ch => BODY[ch] || rename[ch] || '.')))
out.modes.pal = modePal

const js = `// 자동 생성: node build-art.js art-source.txt (ChatGPT 그림)\n// pets·decor·boxes: 칸 글자 a~n 과 그 색. modes: 몸은 O/o/D/K/p(몸 색 따라 바뀜), 나머지는 숫자 칸.\nwindow.ART = ${JSON.stringify(out)}\n`
fs.writeFileSync('art.js', js)
for (const k in out) console.log(k, out[k].items.map(i => i[0].length + 'x' + i.length).join(' '))
console.log(JSON.stringify(out.modes.pal))
console.log(out.modes.items[2].join('\n'))
console.log(out.boxes.items[6].join('\n'))
