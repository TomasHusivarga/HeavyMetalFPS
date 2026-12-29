import { distance, type Point } from '../house/map.ts'
import type { Game, Session } from '../house/rules.ts'
import { earnings } from './career.ts'
import {
  capacity,
  circuits,
  gainPercent,
  gear,
  isRig,
  maxHealth,
  upgradeLabel,
  upgrades,
} from './gear.ts'
import { districtAt, districts, extent, local, road, roadPoint } from './land.ts'
import { buildings, gates, solids } from './venues.ts'
import { available, destinationName, waypoint } from './waypoint.ts'

const cardinal = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
const translate = (p: Point) => `translate(${p.x} ${p.z})`
const box = (p: Point & { w: number; d: number }) =>
  `<rect x="${p.x - p.w / 2}" y="${p.z - p.d / 2}" width="${p.w}" height="${p.d}"/>`

const roads = [1, 2, 3, 4]
  .map((zone) => {
    const path = [0]
    for (let d = road.approach[0]; d <= road.exit[1]; d += 2) path.push(d)
    path.push(extent)
    return path
      .map((d, i) => {
        const p = roadPoint(zone, d)
        return `${i ? 'L' : 'M'}${+p.x.toFixed(2)} ${+p.z.toFixed(2)}`
      })
      .join('')
  })
  .join('')

function grounds(g: Session) {
  const { field, visited } = g.run
  const terrain = districts
    .map(({ title, accent }, zone) => {
      const fill = visited & (1 << zone) ? 0.18 : 0.065
      const path = zone ? 'M-56 -56L-160 -160H160L56 -56Z' : 'M-56 -56H56V56H-56Z'
      const turn = zone ? (zone - 1) * 90 : 0
      return `<g transform="rotate(${turn})" fill="${accent}">
      <path d="${path}" fill-opacity="${fill}" stroke="${accent}" stroke-opacity=".5" stroke-width=".6"/>
      <text y="${zone ? -164 : -40}" transform="rotate(${zone === 3 ? 180 : 0} 0 -168)">${title}</text>
    </g>`
    })
    .join('')
  const sealed = gates.filter(field.solid)
  const backWalls = sealed
    .map((gate) => {
      const hall = buildings.find((b) => b.chapel && b.zone === gate.zone)
      if (!hall) throw new Error(`Missing hall in district ${gate.zone}`)
      const side = gate.w < gate.d
      const offset = local(gate.zone, 0, 3.5)
      return box({
        x: gate.x + offset.x,
        z: gate.z + offset.z,
        w: side ? 8 : hall.w,
        d: side ? hall.d : 8,
      })
    })
    .join('')
  return `${terrain}
    <g fill="#090909" fill-opacity=".72">${buildings.map(box).join('')}</g>
    <path d="${roads}" fill="none" stroke="#ffe0a2" stroke-opacity=".46" stroke-dasharray="3 3"/>
    <g fill="#84796c">${solids
      .filter((b) => field.solid(b) && b.kind !== 'rail')
      .map(box)
      .join('')}</g>
    <g fill="#dec9a8" stroke="#dec9a8" stroke-width=".5">
      ${solids
        .filter((b) => b.kind === 'panel')
        .map(box)
        .join('')}${backWalls}
    </g>
    <path d="M-160 -160H160V160H-160Z M-159 165v4h40v-4" fill="none" stroke="#d7bb93"/>
    <text x="-105" y="171">40 m</text><text x="146" y="-164">↑ N</text>`
}

function markers(g: Session, heading: number) {
  const r = g.run
  const enemies = g.foes.filter((f) => f.live && f.hp > 0)
  const boss = enemies.find((f) => f.kind === 'press')
  const cases = r.cases.filter((c) => available(r, c))
  return `
    ${enemies.map((f) => `<circle cx="${f.x}" cy="${f.z}" r="${f.elite ? 3 : 1.75}" fill="#ff4936" stroke="${f.elite ? '#ffdab9' : '#290907'}" stroke-width=".65"/>`).join('')}
    ${cases.map((c) => `<path transform="${translate(c)}" d="M0 -5L5 0 0 5 -5 0Z" fill="#ffcb4b" stroke="#201002" stroke-width="1.2"/>`).join('')}
    ${r.stages.map((a) => `<g transform="${translate(a)}" stroke="${a.accent}" stroke-width="1.25" fill="#140b0b"><path d="M-7 -4L0 -8 7 -4 7 4 0 8 -7 4Z"/><path d="${a.claimed ? 'M-4 0l3 3 5 -6' : 'M-4 -4L4 4M4 -4L-4 4M-4 1L-1 4M1 4L4 1'}" fill="none" stroke="#fff4e3" stroke-width="1.7"/></g>`).join('')}
    ${r.amps
      .map(
        (a) => `<g transform="${translate(a)}">
      <circle r="7" stroke="${districts[a.zone].accent}" stroke-width="1.2" fill="#100e0d"/>
      <path d="${a.done ? 'M-4 0l3 3 5 -6' : 'M0 -5L-4 1H0L-1 5 4 -1H1Z'}"
        fill="${a.done ? 'none' : '#fff3d4'}" stroke="#fff3d4" stroke-width="${a.done ? 1.8 : 0.7}"/>
    </g>`,
      )
      .join('')}
    ${
      boss
        ? `<g transform="${translate(boss)}" stroke="#ff5944" stroke-width="2">
      <circle r="9" fill="none"/><path d="M-5 -3l3 2 2 -4 2 4 3 -2 -1 6h-8Z" fill="#ff6753"/>
    </g>`
        : ''
    }
    <g transform="${translate(g.player)} rotate(${heading})">
      <path d="M0 0L-17 -25Q0 -35 17 -25Z" fill="#fff" opacity=".17"/>
      <path d="M0 -9L6 6 0 3 -6 6Z" fill="white" stroke="#060909" stroke-width="1.6"/>
    </g>`
}

function legend(g: Session, heading: number) {
  const { run } = g
  const zone = districtAt(g.player)
  const bearing = cardinal[Math.round(heading / 45) % 8]
  return `
    <div class="chart-position">▲ ${districts[zone].title} &nbsp; / &nbsp; ${bearing} ${heading}°</div>
    <h2 id="chart-title">Festival grounds</h2>
    <div class="chart-key"><span>◆ Treasure</span><span>● Threat</span><span>⚔ B-side</span>${run.boss && !run.bossDown ? '<span>♛ Last Press</span>' : ''}</div>
    <div class="chart-stats">Cases opened · ${run.chests} &nbsp; / &nbsp; Vaults · ${run.hidden} of 4</div>`
}

function ampRows(g: Session) {
  const { run } = g
  return `<div class="chart-power"><span>ϟ &nbsp; Amp circuits</span><b>${run.circuits.size} / ${run.amps.length}</b></div>
    ${run.amps
      .map((amp, index) => {
        const [name, effect] = circuits[amp.zone]
        const charge = amp.active ? `${Math.floor(amp.charge * 100)}% · ` : ''
        const status = amp.done ? '✓ Live' : `${charge}${Math.round(distance(g.player, amp))} m`
        return `<button type="button" class="chart-amp" data-kind="amp" data-index="${index}" ${amp.done ? 'disabled' : ''} style="--zone:${districts[amp.zone].accent}">
        <span><b>${cardinal[2 * (amp.zone - 1)]} / ${districts[amp.zone].title}</b><span>${status}</span></span>
        <span class="chart-effect"><strong>${name}</strong> · ${effect}</span>
      </button>`
      })
      .join('')}`
}

function stageRows(g: Session) {
  const sites = g.run.stages
  const won = sites.filter((a) => a.claimed).length
  return `<div class="chart-power"><span>Side stages</span><b>${won} / ${sites.length}</b></div>
 ${sites
   .map((a, i) => {
     const status = a.claimed
       ? '✓ Equipped'
       : a.slot >= 0
         ? 'Fighting'
         : g.run.boss
           ? 'Opens in Encore'
           : Math.round(distance(g.player, a)) + ' m'
     const guide =
       a.id === 'hammer' ? 'Jump the shockwave.' : 'Stay between the rails. Dodge the volley.'
     return `<button type="button" class="chart-amp chart-stage" data-kind="stage" data-index="${i}" ${available(g.run, a) ? '' : 'disabled'} style="--zone:${a.accent}">
     <span><b>${a.id === 'hammer' ? 'NW' : 'SE'} / ${a.name}</b><span>${status}</span></span>
     ${a.claimed ? '' : '<span class="chart-effect">' + guide + '</span>'}
     <span class="chart-effect"><strong>${a.prize}</strong> · ${a.effect}</span>
   </button>`
   })
   .join('')}`
}

function equipment({ run, hp }: Session) {
  const ranks = (rig: boolean) =>
    upgrades
      .filter((id) => isRig(id) === rig && run.rank[id])
      .map((id) => {
        const rank = run.rank[id]
        return `<span>${upgradeLabel(id, rank)} <b>${rank}/${capacity(id)}</b></span>`
      })
      .join('')
  const relics = Array.from(
    run.relics,
    (id) => `<span>${gear[id][0]}${id === 'encore' && run.revived ? ' · Used' : ''}</span>`,
  ).join('')
  return `<div class="chart-power"><span>Roadie · Lv ${run.level}</span><b>${earnings(run)} scrap</b></div>
    <div class="chart-list">
      <span>HP <b>${hp}/${maxHealth(run.rank)}</b></span><span>Kills <b>${run.kills}</b></span>
      <span>Precision <b>${run.precision}</b></span><span>Best combo <b>${run.peak}×</b></span>
    </div>
    <h3>Automatic rigs</h3><div class="chart-list">${ranks(true)}</div>
    <h3>Suit mods</h3><div class="chart-list">${ranks(false) || 'None equipped'}</div>
    <h3>Relics</h3><div class="chart-list">${relics || 'None collected'}</div>
    ${
      run.stages.some((a) => a.claimed)
        ? `<h3>B-sides</h3><div class="chart-list">${run.stages
            .filter((a) => a.claimed)
            .map((a) => `<span>${a.prize}</span>`)
            .join('')}</div>`
        : ''
    }
    ${run.boost ? `<h3>Gain Stage · +${gainPercent(run.boost)}% damage</h3>` : ''}`
}

function pageList(list: HTMLElement, event: KeyboardEvent) {
  if (list.scrollHeight <= list.clientHeight || event.ctrlKey || event.altKey || event.metaKey)
    return
  const page = list.clientHeight * 0.88
  if (event.key === 'PageDown') list.scrollTop += page
  else if (event.key === 'PageUp') list.scrollTop -= page
  else if (event.key === 'Home') list.scrollTop = 0
  else if (event.key === 'End') list.scrollTop = list.scrollHeight
  else return
  event.preventDefault()
}

export function chart() {
  const panel = document.createElement('section')
  panel.id = 'chart'
  panel.hidden = true
  panel.setAttribute('aria-labelledby', 'chart-title')
  const border = extent + 16
  panel.innerHTML = `<div class="chart-sheet">
    <div class="chart-plan">
      <svg role="img" aria-label="Festival map, north up" viewBox="${-border} ${-border} ${2 * border} ${2 * border}"></svg>
      <div class="chart-targets"></div>
    </div>
    <div class="chart-notes">
      <div class="chart-readout"></div>
      <div class="chart-tools">
        <button type="button" id="chart-amps" aria-pressed="true">Circuits</button>
        <button type="button" id="chart-sides" aria-pressed="false">B-sides</button>
        <button type="button" id="chart-gear" aria-pressed="false">Gear &amp; stats</button>
      </div>
      <div id="chart-circuits"></div>
      <div id="chart-stages" hidden></div>
      <div id="chart-loadout" hidden></div>
      <div id="chart-pin" role="status"></div>
      <small>↑ ↓ Select &nbsp; / &nbsp; Enter confirm</small>
      <button type="button" id="close-chart"><span data-keys="map">Tab</span> / Esc &nbsp; Return</button>
    </div></div>`
  const find = (selector: string) => {
    const node = panel.querySelector<HTMLElement>(selector)
    if (!node) throw new Error(`Missing chart element: ${selector}`)
    return node
  }
  const map = panel.querySelector('svg')
  if (!map) throw new Error('Missing festival map')
  const notes = find('.chart-readout')
  const targets = find('.chart-targets')
  const amps = find('#chart-circuits')
  const loadout = find('#chart-loadout')
  const stages = find('#chart-stages')
  const status = find('#chart-pin')
  const pin = waypoint()
  const cue = document.createElement('span')
  cue.id = 'run-pin'
  cue.hidden = true
  const arrow = cue.appendChild(document.createElement('i'))
  const range = cue.appendChild(document.createElement('span'))
  const place = document.getElementById('run-place')
  if (!place) throw new Error('Missing survival HUD')
  place.append(cue)
  document.body.append(panel)
  const tabs = new Map([
    ['chart-amps', amps],
    ['chart-gear', loadout],
    ['chart-sides', stages],
  ])
  let pane = amps
  function selectTab(key: string) {
    for (const [id, list] of tabs) {
      list.hidden = id !== key
      find('#' + id).setAttribute('aria-pressed', String(!list.hidden))
      if (!list.hidden) pane = list
    }
  }
  panel.onkeydown = (event) => {
    if (!['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(event.key))
      return pageList(pane.scrollHeight > pane.clientHeight ? pane : panel, event)
    event.preventDefault()
    const buttons = Array.from(panel.querySelectorAll<HTMLElement>('button:enabled')).filter(
      (button) => !button.closest('[hidden]'),
    )
    const direction = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : -1
    if (!(document.activeElement instanceof HTMLElement)) return
    const index = buttons.indexOf(document.activeElement)
    buttons[(index + direction + buttons.length) % buttons.length].focus()
  }
  return {
    show(g: Session) {
      const heading = ((Math.round((g.yaw * 180) / Math.PI) % 360) + 360) % 360
      map.innerHTML = grounds(g) + markers(g, heading)
      const { run } = g
      notes.innerHTML = legend(g, heading)
      amps.innerHTML = ampRows(g)
      loadout.innerHTML = equipment(g)
      stages.innerHTML = stageRows(g)
      selectTab('chart-amps')
      targets.replaceChildren()
      const marks = { case: run.cases, amp: run.amps, stage: run.stages }
      for (const [kind, list] of Object.entries(marks)) {
        list.forEach((point, index) => {
          if (!available(run, point)) return
          const button = document.createElement('button')
          button.type = 'button'
          button.className = 'chart-marker'
          button.dataset.kind = kind
          button.dataset.index = String(index)
          button.style.left = `${50 + (point.x * 50) / border}%`
          button.style.top = `${50 + (point.z * 50) / border}%`
          const label = `${destinationName(point)} · ${districts[districtAt(point)].title} · ${Math.round(distance(g.player, point))} m`
          button.title = label
          button.setAttribute('aria-label', label)
          targets.append(button)
        })
      }
      const destination = (button: HTMLElement) =>
        marks[button.dataset.kind as keyof typeof marks][Number(button.dataset.index)]
      const refresh = () => {
        const selected = pin.current(run)
        panel.querySelectorAll<HTMLElement>('[data-kind]:enabled').forEach((button) => {
          button.setAttribute('aria-pressed', String(destination(button) === selected))
        })
        status.textContent = selected
          ? `${destinationName(selected)} · ${districts[districtAt(selected)].title} · ${Math.round(distance(g.player, selected))} m`
          : 'Pin an amp, case or B-side'
        if (selected) {
          const clear = document.createElement('button')
          clear.type = 'button'
          clear.id = 'chart-clear'
          clear.textContent = 'Clear pin'
          status.append(clear)
        }
      }
      refresh()
      panel.onclick = (event) => {
        const button = (event.target as Element).closest('button')
        if (!button) return
        if (tabs.has(button.id)) return selectTab(button.id)
        if (button.id === 'chart-clear') {
          pin.toggle(run)
          find('#close-chart').focus()
        } else if (button.dataset.kind) {
          pin.toggle(run, destination(button))
          if (button.dataset.kind === 'stage') selectTab('chart-sides')
        } else return
        refresh()
      }
      panel.hidden = false
      panel.scrollTop = 0
      amps.scrollTop = stages.scrollTop = loadout.scrollTop = 0
    },
    hide() {
      panel.hidden = true
      panel.onclick = null
    },
    update(g: Game) {
      const aim = pin.bearing(g)
      if (cue.hidden !== !aim) cue.hidden = !aim
      if (!aim) return
      const text = `${aim.kind} · ${aim.meters} m`
      if (range.textContent !== text) range.textContent = text
      arrow.style.transform = `rotate(${aim.angle}rad)`
      if (arrow.hidden !== !aim.meters) arrow.hidden = !aim.meters
    },
  }
}
