import type { Game } from '../house/rules.ts'
import { capacity, supports, upgradeLabel } from './gear.ts'
import { districts } from './land.ts'
import { duration, formatTime, waveSeconds, xpCost } from './run.ts'

function label(node: HTMLElement, value: string) {
  if (node.textContent !== value) node.textContent = value
}

function fill(node: HTMLElement, fraction: number) {
  const width = Math.round(Math.max(0, Math.min(1, fraction)) * 1000) / 10 + '%'
  if (node.style.width !== width) node.style.width = width
}

function show(node: HTMLElement, visible: boolean) {
  if (node.hidden !== !visible) node.hidden = !visible
}

export function readout() {
  const hud = document.getElementById('hud')!
  const root = hud.appendChild(document.createElement('div'))
  root.id = 'run-hud'
  root.hidden = true
  root.innerHTML = `
    <div id="run-place">
      <div><span id="run-zone"></span> <kbd>Tab</kbd> Map</div>
      <span id="run-kills"></span> <span id="run-combo"></span>
    </div>
    <div id="run-time">
      <div id="run-clock"></div><div id="run-wave"></div>
    </div>
    <div id="run-boss">
      The Last Press <span id="run-health"></span>
      <div class="run-track"><i id="run-blood"></i></div>
    </div>
    <div id="run-progress">
      <span id="run-level"></span> <span id="run-xp"></span>
      <div class="run-track"><i id="run-gain"></i></div>
    </div>
    <div id="run-rigs"></div>
    <div id="run-status"></div>
    <div id="run-bearing" aria-label="Damage direction"></div>`

  const find = (name: string) => root.querySelector<HTMLElement>('#run-' + name)!
  const place = find('place'),
    zone = find('zone'),
    kills = find('kills'),
    combo = find('combo')
  const time = find('time'),
    clock = find('clock'),
    wave = find('wave')
  const boss = find('boss'),
    health = find('health'),
    blood = find('blood')
  const level = find('level'),
    xp = find('xp'),
    gain = find('gain')
  const bearing = find('bearing'),
    status = find('status')
  const rigs = supports.map((id) => {
    const row = find('rigs').appendChild(document.createElement('div'))
    const title = row.appendChild(document.createElement('span'))
    const number = row.appendChild(document.createElement('span'))
    return { id, row, title, number, rank: -1 }
  })

  return (g: Game) => {
    const r = g.run
    hud.classList.toggle('on-tour', !!r)
    show(root, !!r)
    if (!r) return

    const district = districts[r.district]
    if (zone.textContent !== district.title) {
      label(zone, district.title)
      place.style.setProperty('--local', district.accent)
    }
    label(kills, r.kills === 1 ? '1 kill' : r.kills + ' kills')
    label(combo, r.combo > 1 ? r.combo + 'x' : '')

    show(time, !r.boss)
    show(boss, r.boss)
    if (r.boss) {
      const press = g.foes[g.foes.length - 1]
      const ratio = Math.max(0, press.hp / press.max)
      label(health, Math.ceil(ratio * 100) + '%')
      fill(blood, ratio)
    } else {
      const remaining = Math.max(0, Math.ceil(duration - r.elapsed))
      label(clock, formatTime(remaining))
      label(wave, 'Wave ' + (r.wave + 1) + ' / ' + Math.ceil(duration / waveSeconds))
    }

    const cost = xpCost(r.level)
    label(level, 'Lv ' + r.level)
    label(xp, Math.floor(r.xp) + ' / ' + cost + ' XP')
    fill(gain, r.xp / cost)
    for (const rig of rigs) {
      const rank = r.rank[rig.id]
      if (rank === rig.rank) continue
      rig.rank = rank
      rig.row.hidden = !rank
      rig.row.classList.toggle('evolved', rank === capacity(rig.id))
      label(rig.title, rank ? upgradeLabel(rig.id, rank) : '')
      label(rig.number, rank ? String(rank) : '')
    }

    label(
      status,
      [
        r.shield > 0 && 'Shield ' + Math.ceil(r.shield) + 's',
        r.redline > 0 && 'Redline ' + Math.ceil(r.redline) + 's',
        r.boosted && 'Next shot 2x',
      ]
        .filter(Boolean)
        .join('   /   '),
    )
    show(bearing, !!r.warning)
    if (r.warning) {
      bearing.style.transform = `translate(-50%, -50%) rotate(${r.direction - g.yaw}rad)`
      bearing.style.opacity = String(Math.min(1, r.warning * 4))
    }
  }
}
