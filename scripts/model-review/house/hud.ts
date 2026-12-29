import { maxHealth } from '../survival/gear.ts'
import { type Action, bindingLabel } from '../tour/bindings.ts'
import { suit } from './roadie-motion.ts'
import { doubleReload, type Game, jawReload, objective, prompt } from './rules.ts'

export function showBindings() {
  for (const node of document.querySelectorAll<HTMLElement>('[data-keys]')) {
    const keys = node.dataset.keys?.split(' ') as Action[]
    const labels = keys.map(bindingLabel)
    const compact = keys.length === 4 && labels.every((key) => key.length === 1)
    node.textContent = labels.join(compact ? '' : ' / ')
  }
  document.getElementById('charge')?.classList.toggle('long', bindingLabel('rush').length > 1)
}

const reloading = 'Reloading'
const weaponNames = { jaw: 'Jawbreaker', shotgun: 'Shotgun' }
function cue(g: Game) {
  if (g.exit) return ''
  const task = prompt(g, bindingLabel('use'), bindingLabel('rush'))
  if (task) return task
  if (g.reload) return reloading
  if (g.loaded || g.reserve) return ''
  if (!g.spare.loaded && !g.spare.reserve) return `${bindingLabel('bash')}  /  Bash`
  const spare = g.weapon === 'jaw' ? 'shotgun' : 'jaw'
  return `${bindingLabel(spare)}  /  ${weaponNames[spare]}`
}

export function instruments() {
  const panel = document.getElementById('instruments') as HTMLElement
  const find = (id: string) => document.getElementById(id) as HTMLElement
  const rounds = Array.from({ length: 6 }, () =>
    find('rounds').appendChild(document.createElement('i')),
  )
  const setText = (id: string, value: string) => {
    const node = find(id)
    if (node.textContent !== value) node.textContent = value
  }
  return (g: Game) => {
    const double = g.weapon === 'shotgun'
    panel.classList.toggle('double', double)
    panel.classList.toggle('critical', g.hp < 33)
    panel.classList.toggle('spent', g.motion.recharge > 0)
    const limit = g.run ? maxHealth(g.run.rank) : 100
    panel.classList.toggle('over', g.hp > limit)
    find('drive').style.setProperty('--empty', `${(100 * g.motion.recharge) / suit.recharge}%`)
    find('vitals').style.setProperty('--empty', `${Math.max(0, 100 - (100 * g.hp) / limit)}%`)
    find('hp').classList.toggle('low', g.hp < 33)
    find('count').classList.toggle('low', !g.loaded)
    rounds.forEach((slug, i) => {
      slug.hidden = double && i >= 2
      slug.classList.toggle('loaded', i < g.loaded)
    })
    find('marker').style.opacity = String(Math.min(1, g.hit * 10))
    find('marker').classList.toggle('lethal', g.kill)
    setText('current', weaponNames[g.weapon])
    setText('hp', String(g.hp))
    setText('count', String(g.loaded))
    setText('reserve', g.run?.relics.has('feed') ? '/ ∞' : `/ ${g.reserve}`)
    find('job').hidden = !!g.exit
    setText('job', objective(g))
    const hint = cue(g)
    const cycle = hint === reloading
    const message = find('cue')
    message.classList.toggle('cycling', cycle)
    if (cycle)
      message.style.setProperty(
        '--cycle',
        String(1 - g.reload / (double ? doubleReload : jawReload)),
      )
    setText('cue', hint)
    setText('note', g.message ? g.notice : '')
    find('damage').style.opacity = String(g.hurt * 1.6)
    find('reticle').style.color = g.hit ? (g.kill ? '#ff4b21' : '#ffcf89') : 'ivory'
    find('reticle').style.transform = `translate(-50%,-50%) scale(${1 - g.aim * 0.41 + g.kick * 2})`
    find('echo').style.opacity = String(
      Math.min(1, Math.max(0, Math.min((g.exit - 0.22) * 7, (1.48 - g.exit) * 3))),
    )
  }
}
