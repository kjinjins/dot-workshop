// Claude가 일하는지, 사용량이 얼마인지를 파일로 남긴다. 바탕화면 위젯이 이 파일을 읽는다.
// 파일: %USERPROFILE%\.claude\dot-workshop\sessions\<세션>.json
import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Limit } from '../types'

const isWorking = atom({ plugin: 'dot-workshop', key: 'isWorking' } as const, false)
const limits = atom({ plugin: 'dot-workshop', key: 'limits' } as const, [] as Limit[], { shape: 'limits-1' })
const sid = atom({ plugin: 'dot-workshop', key: 'sid' } as const, '')

const pick = (list: readonly { kind: string; percentUsed: number; resetsAt?: string }[]): Limit[] =>
  list.map(l => ({ kind: l.kind, percentUsed: l.percentUsed, resetsAt: l.resetsAt }))

async function writeState($: EngineInterface, ended = false): Promise<void> {
  try {
    const home = (await $.env.get('USERPROFILE')) || (await $.env.get('HOME'))
    if (!home) return
    let id = await read($, sid)
    if (!id) {
      const t = await $.clock.now()
      id = `s${t}-${Math.floor(Math.random() * 1e6)}`
      await update($, sid, () => id)
    }
    const body = {
      working: ended ? false : await read($, isWorking),
      ended,
      limits: await read($, limits),
      updatedAt: await $.clock.now(),
    }
    await $.fs.write(`${home}/.claude/dot-workshop/sessions/${id}.json`, JSON.stringify(body))
  } catch {
    // 위젯이 없어도 세션은 그대로
  }
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    try {
      const usage = await $.session.usage()
      await update($, limits, () => pick(usage.rateLimits))
    } catch {
      // 사용량을 못 읽어도 계속
    }
    $.clock.every(60000, () => writeState($)) // 살아 있다는 신호
    await writeState($)
    return next(e)
  })

  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) {
      await update($, isWorking, () => true)
      await writeState($)
    }
    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    if (e.agentId === undefined) {
      await update($, isWorking, () => false)
      await writeState($)
    }
    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    if (e.changed.includes('rateLimits')) {
      await update($, limits, () => pick(e.rateLimits))
      await writeState($)
    }
    return next(e)
  })

  on('session.end', async ($, e, next) => {
    await writeState($, true)
    return next(e)
  })
}
