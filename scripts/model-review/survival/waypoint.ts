import { distance } from '../house/map.ts'
import type { Game } from '../house/rules.ts'
import type { Run } from './run.ts'
import { gates } from './venues.ts'

type Destination = Run['cases'][number] | Run['amps'][number] | Run['stages'][number]

export function destinationName(p: Destination) {
  return 'prize' in p ? p.name : 'done' in p ? 'Amp' : 'Case'
}

export function available(run: Run, target: Destination) {
  if ('prize' in target)
    return !run.boss && !target.claimed && target.slot < 0 && run.stages.includes(target)
  if ('done' in target) return !target.done && run.amps.includes(target)
  return (
    !target.opened &&
    run.cases.includes(target) &&
    (!target.hidden || gates.some((gate) => gate.zone === target.zone && !run.field.solid(gate)))
  )
}

export function waypoint() {
  let pin: Destination | undefined
  function current(run: Run | undefined) {
    if (pin && (!run || !available(run, pin))) pin = undefined
    return pin
  }
  return {
    current,
    toggle(run: Run, target?: Destination) {
      pin = target && pin !== target && available(run, target) ? target : undefined
    },
    bearing(g: Game) {
      const target = current(g.run)
      if (!target) return
      const meters = Math.round(distance(g.player, target))
      const angle = Math.atan2(target.x - g.player.x, g.player.z - target.z) - g.yaw
      return { meters, angle, kind: destinationName(target) }
    },
  }
}
