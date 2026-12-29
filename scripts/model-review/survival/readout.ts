import type { Game } from '../house/rules.ts'
import { championScrap } from './b-sides.ts'
import { capacity, supports, upgradeLabel } from './gear.ts'
import { districts } from './land.ts'
import { formatTime, type Run, remainingSeconds, waveCount, xpCost } from './run.ts'
import { mortarTime, rushPrompt, warningSeconds } from './warning.ts'

function label(node: HTMLElement, value: string) {
  if (node.textContent !== value) node.textContent = value
}

function fill(node: HTMLElement, fraction: number) {
  const width = `${Math.round(Math.max(0, Math.min(1, fraction)) * 1000) / 10}%`
  if (node.style.width !== width) node.style.width = width
}

function show(node: HTMLElement, visible: boolean) {
  if (node.hidden !== !visible) node.hidden = !visible
}

export function readout() {
  const hud = document.getElementById('hud')
  if (!hud) throw new Error('Missing HUD')
  const root = hud.appendChild(document.createElement('div'))
  root.id = 'run-hud'
  root.hidden = true
  root.innerHTML = `
    <div id="run-place">
      <div><span id="run-zone"></span> <kbd data-keys="map">Tab</kbd> Map</div>
      <span id="run-kills"></span> <span id="run-combo"></span>
    </div>
    <div id="run-time">
      <div id="run-encore" hidden></div>
      <div id="run-clock"></div><div id="run-wave"></div>
      <div id="run-prize" hidden></div>
      <div id="run-rival" hidden>
        <span id="run-name"></span>
        <div class="run-track"><i id="run-armour"></i></div>
      </div>
    </div>
    <div id="run-boss">
      The Last Press <span id="run-health"></span>
      <div class="run-track"><i id="run-blood"></i></div>
    </div>
    <div id="run-progress">
      <span id="run-level"></span> <span id="run-xp"></span>
      <div class="run-track"><i id="run-gain"></i></div>
      <div id="run-collect" hidden>Collect XP crystals</div>
    </div>
    <div id="run-rigs"></div>
    <div id="run-status"></div>
    <div id="run-dive" hidden><span>Stage Dive</span><i id="run-boot"></i></div>
    <div id="run-mortar" hidden>
      Mortar <span id="run-escape" hidden><kbd data-keys="rush">Q</kbd> Rush</span>
      <div class="run-track"><i id="run-fuse"></i></div>
    </div>
    <div id="run-bearing" aria-label="Damage direction"></div>`

  const find = (name: string) => {
    const node = root.querySelector<HTMLElement>(`#run-${name}`)
    if (!node) throw new Error(`Missing HUD element: ${name}`)
    return node
  }
  const place = find('place'),
    zone = find('zone'),
    kills = find('kills'),
    combo = find('combo')
  const time = find('time'),
    encore = find('encore'),
    clock = find('clock'),
    wave = find('wave')
  const prize = find('prize')
  const rival = find('rival'),
    title = find('name'),
    armour = find('armour')
  const boss = find('boss'),
    health = find('health'),
    blood = find('blood')
  const level = find('level'),
    xp = find('xp'),
    collect = find('collect'),
    gain = find('gain')
  const bearing = find('bearing'),
    status = find('status')
  const dive = find('dive')
  const charge = find('boot')
  const mortar = find('mortar'),
    rush = find('escape'),
    fuse = find('fuse')
  const prompt = rushPrompt()
  const rigs = supports.map((id) => {
    const row = find('rigs').appendChild(document.createElement('div'))
    const title = row.appendChild(document.createElement('span'))
    const number = row.appendChild(document.createElement('span'))
    return { id, row, title, number, rank: -1 }
  })

  function showStage(g: Game, r: Run) {
    const site = r.stages.find((a) => a.slot >= 0)
    const reward = !site && r.stages.find((a) => a.prizeUntil > r.elapsed)
    const parent = r.boss ? boss : time
    time.classList.toggle('duel', !!site || !!reward)
    show(prize, !!reward)
    if (reward) {
      if (prize.parentElement !== parent) parent.appendChild(prize)
      label(prize, reward.prize + '  +' + championScrap + ' scrap')
      prize.style.color = reward.accent
    }
    show(rival, !!site)
    if (site) {
      if (rival.parentElement !== parent) parent.appendChild(rival)
      const foe = g.foes[site.slot]
      const power = foe.hp / foe.max
      label(title, site.name + ' ' + Math.ceil(power * 100) + '%')
      fill(armour, power)
      if (armour.style.getPropertyValue('--rival') !== site.accent)
        armour.style.setProperty('--rival', site.accent)
    }
    return site || reward
  }

  function updateClock(g: Game, r: Run) {
    const site = showStage(g, r)
    show(time, !r.boss)
    show(boss, r.boss)
    if (r.boss) {
      const press = g.foes[g.foes.length - 1]
      const ratio = Math.max(0, press.hp / press.max)
      label(health, `${Math.ceil(ratio * 100)}%`)
      fill(blood, ratio)
    } else {
      show(encore, r.endless && !site)
      if (r.endless) label(encore, `Encore ${r.loops}`)
      label(clock, formatTime(remainingSeconds(r)))
      label(wave, `Wave ${r.wave + 1} / ${waveCount(r)}`)
    }
  }

  function updateGear(r: Run) {
    const cost = xpCost(r.level)
    label(level, `Lv ${r.level}`)
    label(xp, `${Math.floor(r.xp)} / ${cost} XP`)
    fill(gain, r.xp / cost)
    show(
      collect,
      r.level === 1 && !r.xp && r.drops.some((d) => d.kind === 'xp' && !d.pull && d.age > 0.65),
    )
    for (const rig of rigs) {
      const rank = r.rank[rig.id]
      if (rank === rig.rank) continue
      rig.rank = rank
      rig.row.hidden = !rank
      rig.row.classList.toggle('evolved', rank === capacity(rig.id))
      label(rig.title, rank ? upgradeLabel(rig.id, rank) : '')
      label(rig.number, rank ? String(rank) : '')
    }

    const boots = r.stages.some((a) => a.id === 'hammer' && a.claimed)
    show(dive, boots)
    if (boots) {
      fill(charge, 1 - r.dive / 3)
      dive.classList.toggle('ready', r.dive <= 1e-8)
    }
    label(
      status,
      [
        r.shield > 0 && `Shield ${Math.ceil(r.shield)}s`,
        r.redline > 0 && `Redline ${Math.ceil(r.redline)}s`,
        r.boosted && 'Next shot 2x',
      ]
        .filter(Boolean)
        .join('   /   '),
    )
  }

  function updateDanger(g: Game, r: Run) {
    const remaining = mortarTime(g)
    show(mortar, remaining > 0)
    show(rush, prompt(g, remaining > 0))
    if (remaining > 0) fill(fuse, Math.ceil((remaining / warningSeconds) * 10) / 10)
    show(bearing, !!r.warning)
    if (r.warning) {
      bearing.style.transform = `translate(-50%, -50%) rotate(${r.direction - g.yaw}rad)`
      bearing.style.opacity = String(Math.min(1, r.warning * 4))
    }
  }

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
    label(kills, r.kills === 1 ? '1 kill' : `${r.kills} kills`)
    label(combo, r.combo > 1 ? `${r.combo}x` : '')
    updateClock(g, r)
    updateGear(r)
    updateDanger(g, r)
  }
}
