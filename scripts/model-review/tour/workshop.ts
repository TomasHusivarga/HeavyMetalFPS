import { armory } from '../house/armory'
import { modelURI } from '../house/assets'
import { finish } from '../house/jawbreaker'
import { type Career, type Patch, patches, prices } from '../survival/career'
import { type FinishId, finishes, finishIds } from '../survival/finishes'
import { gear } from '../survival/gear'
import { insignia } from '../survival/insignia'
import { districts } from '../survival/land'
import { studio } from './locker/studio'

const field = (id: string) => document.getElementById(id)!
const button = (id: string) => field(id) as HTMLButtonElement
const pressed = (node: HTMLElement, on: boolean) => node.setAttribute('aria-pressed', String(on))
const currency = (amount: number) => amount.toLocaleString('en-US') + ' scrap'

function turntable(cannon: string, atlas: string) {
  const initialAngle = 0.91
  const box = field('turntable')
  const note = field('turntable-note')
  let view: ReturnType<typeof studio> | undefined
  let paint: ((id: FinishId) => void) | undefined
  let selected: FinishId = 'stock'

  async function load() {
    box.setAttribute('aria-busy', 'true')
    note.textContent = 'Fitting the gun'
    let current: ReturnType<typeof studio> | undefined
    try {
      current = studio(box.querySelector('canvas')!)
      view = current
      const ready = await current.load(modelURI(cannon), true, async (scene, meshes) => {
        for (const mesh of meshes) if (/^(Loader|Grasp)_/.test(mesh.name)) mesh.setEnabled(false)
        const coat = await armory(scene, atlas)
        if (scene.isDisposed || current !== view) return
        paint = finish(scene, meshes, coat).paint
        paint(selected)
      })
      if (ready && view === current) {
        current.reset(initialAngle)
        note.textContent = 'Drag or use arrows to rotate'
      }
    } catch {
      if (current === view) note.textContent = 'Preview unavailable'
    } finally {
      if (current === view) box.removeAttribute('aria-busy')
    }
  }

  async function redraw(current: ReturnType<typeof studio>, id: FinishId) {
    if (!paint) return
    box.setAttribute('aria-busy', 'true')
    try {
      paint(id)
      await current.redraw()
    } catch {
      if (current === view) note.textContent = 'Preview unavailable'
    } finally {
      if (current === view && selected === id) box.removeAttribute('aria-busy')
    }
  }
  box.onkeydown = (event) => {
    const delta = 16
    if (event.key === 'ArrowLeft') view?.orbit(-delta, 0)
    else if (event.key === 'ArrowRight') view?.orbit(delta, 0)
    else if (event.key === 'ArrowUp') view?.orbit(0, -delta)
    else if (event.key === 'ArrowDown') view?.orbit(0, delta)
    else if (event.key === 'Home') view?.reset(initialAngle)
    else return
    event.preventDefault()
  }
  return {
    show(id: FinishId) {
      selected = id
      box.hidden = false
      if (!view) void load()
      else void redraw(view, id)
    },
    close() {
      if (view) {
        view.dispose()
        view = paint = undefined
        // The studio releases its WebGL context along with the model.
        const canvas = box.querySelector('canvas')!
        canvas.replaceWith(canvas.cloneNode())
      }
      box.removeAttribute('aria-busy')
      box.hidden = true
    },
  }
}

function paintHint(id: FinishId) {
  if (id === 'access') return 'Power all four amps and beat the Last Press in one run.'
  if (id === 'gold') return 'Defeat the Last Press.'
  if (id === 'stock') return 'The Roadie’s original blackened steel.'
  return 'Open the vault in ' + districts[finishIds.indexOf(id)].title + '.'
}

export function workbench(career: Career, cannon: string, atlas: string) {
  const panel = field('bench') as HTMLDialogElement
  const listing = field('inventory')
  const patchTab = button('suit-patches')
  const paintTab = button('gun-finishes')
  const inspect = field('showpiece')
  const icon = field('patch-icon')
  const fit = button('fit-item')
  const viewer = turntable(cannon, atlas)
  const { data } = career
  let patch: Patch = 'magnet'
  let skin: FinishId = 'stock'
  let reward: FinishId | undefined
  let paint = false

  function balance() {
    const total = currency(data.scrap)
    field('stash').textContent = total
    field('bench-funds').textContent = total + (career.persistent ? '' : ' · session only')
  }

  function showPatch() {
    const [name, effect] = gear[patch]
    const cost = prices[patch]
    const short = cost - data.scrap
    const owned = data.owned.includes(patch)
    inspect.style.setProperty('--swatch', '#ff9236')
    icon.innerHTML = insignia(patch)
    field('item-name').textContent = name
    field('item-effect').textContent =
      patch === 'plate' ? 'Start at 125 HP. +25 maximum health.' : effect
    fit.disabled = !owned && short > 0
    if (data.patch === patch) fit.textContent = 'Remove patch'
    else if (owned) fit.textContent = 'Equip patch'
    else if (short > 0) fit.textContent = 'Need ' + currency(short) + ' more'
    else fit.textContent = 'Unlock & equip · ' + currency(cost)
  }

  function showPaint() {
    const item = finishes[skin]
    const owned = data.skins.includes(skin)
    inspect.style.setProperty('--swatch', item.swatch)
    field('item-name').textContent = item.name
    field('item-effect').textContent =
      owned && skin === 'access'
        ? 'Each amp you power lights its district on the gun.'
        : owned && skin !== 'stock'
          ? 'Unlocked for the Jawbreaker.'
          : paintHint(skin)
    fit.disabled = !owned || data.paint === skin
    fit.textContent = !owned ? 'Locked' : data.paint === skin ? 'Equipped' : 'Equip finish'
    viewer.show(skin)
  }

  function status(id: string) {
    if (id === data.patch || id === data.paint) return 'Equipped'
    if (paint) return data.skins.includes(id as FinishId) ? 'Owned' : 'Locked'
    return data.owned.includes(id as Patch) ? 'Owned' : currency(prices[id as Patch])
  }

  function update() {
    balance()
    for (const row of listing.querySelectorAll('button')) {
      const id = row.dataset.item!
      pressed(row, id === (paint ? skin : patch))
      row.querySelector('small')!.textContent = status(id)
    }
    if (paint) showPaint()
    else showPatch()
  }

  function list(showPaints: boolean) {
    paint = showPaints
    pressed(patchTab, !paint)
    pressed(paintTab, paint)
    listing.replaceChildren()
    icon.hidden = paint
    if (!paint) viewer.close()
    field('bench-tip').textContent = paint
      ? 'Preview any finish, even while locked.'
      : 'One patch per run. Starts at rank 1 and uses one of five suit slots.'
    for (const id of paint ? finishIds : patches) {
      const row = document.createElement('button')
      row.dataset.item = id
      if (paint) {
        const { name, swatch } = finishes[id as FinishId]
        row.style.setProperty('--swatch', swatch)
        row.innerHTML = '<i aria-hidden="true"></i>' + name
      } else row.innerHTML = insignia(id as Patch) + gear[id as Patch][0]
      row.append(document.createElement('small'))
      row.onclick = () => {
        if (paint) skin = id as FinishId
        else patch = id as Patch
        update()
      }
      listing.append(row)
    }
    update()
  }
  patchTab.onclick = () => list(false)
  paintTab.onclick = () => list(true)
  fit.onclick = () => {
    if (paint) career.paint(skin)
    else career.equip(data.patch === patch ? null : patch)
    update()
    listing
      .querySelector<HTMLButtonElement>('[aria-pressed="true"]')
      ?.focus({ preventScroll: true })
  }
  button('workshop').onclick = () => {
    career.refresh()
    patch = data.patch ?? patches.find((id) => !data.owned.includes(id)) ?? 'magnet'
    skin = reward ?? data.paint
    const record = [
      data.best + ' kills',
      data.chain + ' chain',
      data.clears + (data.clears === 1 ? ' clear' : ' clears'),
    ]
    if (data.encore) record.push('Encore ' + data.encore)
    field('bench-record').textContent = data.best
      ? 'Best  /  ' + record.join('   ·   ')
      : 'Scrap pays out at the end of a run.'
    panel.showModal()
    list(!!reward)
    reward = undefined
    panel.scrollTop = 0
    if (paint && !fit.disabled) fit.focus()
    else (paint ? paintTab : patchTab).focus({ preventScroll: true })
  }
  button('leave-bench').onclick = () => panel.close()
  panel.onclose = () => viewer.close()
  balance()
  return (unlocked?: FinishId) => {
    reward = unlocked
    balance()
  }
}
