import type { Game } from '../house/rules.ts'
import { type FinishId, finishIds } from './finishes.ts'
import { type Support, supports, type Upgrade } from './gear.ts'
import { createRun, type Difficulty, difficulties, type Run } from './run.ts'

export const careerKey = 'heavy-metal-fps:career:1'
export const prices = {
  magnet: 20,
  rush: 45,
  loader: 90,
  leech: 160,
  plate: 230,
  tempo: 340,
  slugs: 500,
} satisfies Record<Exclude<Upgrade, Support>, number>
export type Patch = keyof typeof prices
export const patches = Object.keys(prices) as Patch[]
type Store = Pick<Storage, 'getItem' | 'setItem'>
type RecordBook = {
  starter: Support
  difficulty: Difficulty
  scrap: number
  owned: Patch[]
  patch: Patch | null
  skins: FinishId[]
  paint: FinishId
  clears: number
  best: number
  chain: number
  encore: number
}

function count(value: unknown) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : 0
}

function restore(raw: string | null): RecordBook {
  let data: Partial<RecordBook> = {}
  try {
    data = JSON.parse(raw ?? '{}') ?? {}
  } catch {
    data = {}
  }
  const owned = patches.filter((p) => Array.isArray(data.owned) && data.owned.includes(p))
  const skins = finishIds.filter(
    (p) => p === 'stock' || (Array.isArray(data.skins) && data.skins.includes(p)),
  )
  return {
    starter: supports.find((id) => id === data.starter) ?? 'driver',
    difficulty:
      typeof data.difficulty === 'string' && Object.hasOwn(difficulties, data.difficulty)
        ? data.difficulty
        : 'loud',
    scrap: count(data.scrap),
    owned,
    patch: owned.find((id) => id === data.patch) ?? null,
    skins,
    paint: skins.find((id) => id === data.paint) ?? 'stock',
    clears: count(data.clears),
    best: count(data.best),
    chain: count(data.chain),
    encore: count(data.encore),
  }
}

export function earnings(r: Run) {
  const percent = Math.round(difficulties[r.difficulty].reward * 100)
  return Math.floor((r.bank * percent) / 100) - r.paid
}

export function openCareer(access: () => Store = () => localStorage) {
  let store: Store | undefined
  let raw: string | null = null
  try {
    store = access()
    raw = store.getItem(careerKey)
  } catch {
    store = undefined
  }
  const data = restore(raw)
  function refresh() {
    if (!store) return
    try {
      const current = store.getItem(careerKey)
      if (current !== raw) {
        Object.assign(data, restore(current))
        raw = current
      }
    } catch {
      store = undefined
    }
  }
  function save() {
    raw = JSON.stringify(data)
    try {
      store?.setItem(careerKey, raw)
    } catch {
      store = undefined
    }
  }
  function bank(g: Game) {
    const r = g.run
    if (!r || g.result === 'playing' || r.banked) return
    refresh()
    const earned = earnings(r)
    const unlocked: FinishId[] = []
    function unlock(id: FinishId) {
      if (data.skins.includes(id)) return
      unlocked.push(id)
      data.skins.push(id)
    }
    for (const box of r.cases) if (box.hidden && box.opened) unlock(finishIds[box.zone])
    if (g.result === 'won') {
      unlock('gold')
      if (r.amps.length && r.amps.every((amp) => r.circuits.has(amp.zone))) unlock('access')
      if (!r.loops) data.clears++
      data.encore = Math.max(data.encore, r.loops)
    }
    data.chain = Math.max(data.chain, r.peak)
    data.best = Math.max(data.best, r.kills)
    data.scrap += earned
    r.paid += earned
    r.banked = true
    save()
    return { earned, unlocked }
  }
  return {
    data,
    refresh,
    bank,
    get persistent() {
      return !!store
    },
    select(options: { starter: Support; difficulty: Difficulty }) {
      refresh()
      data.starter = options.starter
      data.difficulty = options.difficulty
      save()
    },
    equip(id: Patch | null) {
      refresh()
      if (id !== null && !data.owned.includes(id)) {
        const cost = prices[id]
        if (data.scrap < cost) return false
        data.scrap -= cost
        data.owned.push(id)
      }
      data.patch = id
      save()
      return true
    },
    paint(id: FinishId) {
      refresh()
      if (!data.skins.includes(id)) return false
      data.paint = id
      save()
      return true
    },
    start(seed: number) {
      refresh()
      const run = createRun({ seed, starter: data.starter, difficulty: data.difficulty })
      if (data.patch) run.rank[data.patch] = 1
      return run
    },
  }
}

export type Career = ReturnType<typeof openCareer>
