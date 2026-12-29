import { type Action, action } from '../tour/bindings.ts'
import type { Input, Weapon } from './rules.ts'

export function inputState() {
  const keys = new Set<string>()
  const down = new Set<Action>()
  const taps = new Set<Action>()
  let equip: Weapon | undefined
  function press(code: string) {
    if (keys.has(code)) return
    keys.add(code)
    const id = action(code)
    if (!id || down.has(id)) return
    down.add(id)
    taps.add(id)
    if (id === 'jaw' || id === 'shotgun') equip = id
    return id
  }
  function lift(code: string) {
    keys.delete(code)
    if (
      (code === 'ShiftLeft' || code === 'ShiftRight') &&
      (keys.has('ShiftLeft') || keys.has('ShiftRight'))
    )
      return
    const id = action(code)
    if (id) down.delete(id)
  }
  function clear() {
    keys.clear()
    down.clear()
    taps.clear()
    equip = undefined
  }
  const axis = (a: Action, b: Action) => Number(down.has(a)) - Number(down.has(b))
  const active = (id: Action) => down.has(id) || taps.has(id)
  function read(dragLook: boolean): Input {
    const input = {
      forward: axis('forward', 'back'),
      side: axis('right', 'left'),
      sprint: down.has('sprint'),
      crouch: down.has('crouch'),
      jump: taps.has('jump'),
      dodge: taps.has('rush'),
      equip,
      aim: down.has('aim') && !(dragLook && down.has('sprint')),
      fire: active('fire'),
      melee: active('bash'),
      reload: active('reload'),
      use: taps.has('use'),
    }
    taps.clear()
    return input
  }
  return {
    press,
    lift,
    clear,
    read,
    equipped(weapon: Weapon) {
      if (weapon === equip) equip = undefined
    },
    turn: () => Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft')),
    aiming: () => down.has('aim'),
  }
}
