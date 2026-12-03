// install.cmd 가 부름: Claude 설정(~/.claude/settings.json)에 dot-workshop 모드를 등록한다.
// 이 폴더(압축 푼 곳)를 모드 저장소로 등록하고 켠다. 다른 설정은 건드리지 않고, 고치기 전에 백업을 남긴다.
const fs = require('fs')
const path = require('path')
const os = require('os')

const dir = path.join(os.homedir(), '.claude')
const file = path.join(dir, 'settings.json')
const repo = path.resolve(__dirname, '..')

let s = {}
if (fs.existsSync(file)) {
  try {
    s = JSON.parse(fs.readFileSync(file, 'utf8'))
  } catch {
    console.log('Claude 설정 파일을 읽지 못해 모드 등록은 건너뛰었어요. (위젯은 그대로 작동해요)')
    process.exit(0)
  }
  fs.copyFileSync(file, file + '.dot-workshop-backup')
}
s.extraKnownMarketplaces = s.extraKnownMarketplaces || {}
s.extraKnownMarketplaces['dot-workshop'] = { source: { source: 'directory', path: repo } }
s.enabledPlugins = s.enabledPlugins || {}
s.enabledPlugins['dot-workshop@dot-workshop'] = true
fs.mkdirSync(dir, { recursive: true })
fs.writeFileSync(file, JSON.stringify(s, null, 2))
console.log('Claude에 모드를 등록했어요. Claude 앱을 껐다 켜면 사용량 링이 보여요.')
