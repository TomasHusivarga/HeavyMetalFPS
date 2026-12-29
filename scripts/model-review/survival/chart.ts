import type { Point } from '../house/map.ts'
import type { Session } from '../house/rules.ts'
import { circuits } from './gear.ts'
import { districtAt, districts, extent, local } from './land.ts'
import { buildings, gates, solids } from './venues.ts'

const cardinal = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
const translate = (p: Point) => `translate(${p.x} ${p.z})`
const box = (p: Point & { w: number; d: number }) =>
  `<rect x="${p.x - p.w / 2}" y="${p.z - p.d / 2}" width="${p.w}" height="${p.d}"/>`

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
      const hall = buildings.find((b) => b.chapel && b.zone === gate.zone)!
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
    <path d="M-160 0H160M0 -160V160" stroke="#ffe0a2" stroke-opacity=".36" stroke-dasharray="3 3"/>
    <g fill="#090909" fill-opacity=".72">${buildings.map(box).join('')}</g>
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
  const cases = r.cases.filter(
    (c) =>
      !c.opened &&
      (!c.hidden || gates.some((gate) => gate.zone === c.zone && !r.field.solid(gate))),
  )
  return `
    ${enemies.map((f) => `<circle cx="${f.x}" cy="${f.z}" r="${f.elite ? 3 : 1.75}" fill="#ff4936" stroke="${f.elite ? '#ffdab9' : '#290907'}" stroke-width=".65"/>`).join('')}
    ${cases.map((c) => `<path transform="${translate(c)}" d="M0 -5L5 0 0 5 -5 0Z" fill="#ffcb4b" stroke="#201002" stroke-width="1.2"/>`).join('')}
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
    <div class="chart-key"><span>◆ Treasure</span><span>● Threat</span>${run.boss && !run.bossDown ? '<span>♛ Last Press</span>' : ''}</div>
    <div class="chart-stats">${run.chests} cases opened &nbsp; / &nbsp; ${run.hidden} secrets found</div>
    <div class="chart-power"><span>ϟ &nbsp; Amp circuits</span><b>${run.circuits.size} / ${run.amps.length}</b></div>
    ${run.amps
      .map((amp) => {
        const [name, effect] = circuits[amp.zone]
        const distance = Math.round(Math.hypot(g.player.x - amp.x, g.player.z - amp.z))
        const status = amp.done
          ? '✓ Live'
          : (amp.active ? `${Math.floor(amp.charge * 100)}% · ` : '') + distance + ' m'
        return `<div class="chart-amp" style="--zone:${districts[amp.zone].accent}">
        <div><b>${cardinal[2 * (amp.zone - 1)]} / ${districts[amp.zone].title}</b><span>${status}</span></div>
        <p><strong>${name}</strong> · ${effect}</p>
      </div>`
      })
      .join('')}`
}

export function chart() {
  const panel = document.createElement('section')
  panel.id = 'chart'
  panel.hidden = true
  panel.setAttribute('aria-labelledby', 'chart-title')
  const border = extent + 16
  panel.innerHTML = `<div class="chart-sheet">
    <svg role="img" aria-label="Festival map, north up" viewBox="${-border} ${-border} ${2 * border} ${2 * border}"></svg>
    <div class="chart-notes"><div class="chart-readout"></div>
      <button type="button" id="close-chart">Tab / Esc &nbsp; Return</button>
    </div></div>`
  const map = panel.querySelector('svg')!
  const notes = panel.querySelector('.chart-readout')!
  document.body.append(panel)
  return {
    show(g: Session) {
      const heading = ((Math.round((g.yaw * 180) / Math.PI) % 360) + 360) % 360
      map.innerHTML = grounds(g) + markers(g, heading)
      notes.innerHTML = legend(g, heading)
      panel.hidden = false
      panel.scrollTop = 0
    },
    hide() {
      panel.hidden = true
    },
  }
}
