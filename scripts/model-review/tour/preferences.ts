import { applyBindings, bindingEditor } from './bindings.ts'

const storageKey = 'heavy-metal-fps:options:1'
const initial = {
  sensitivity: 100,
  fov: 96,
  scale: 100,
  music: 100,
  effects: 100,
  invert: false,
  reduced: false,
  simple: false,
}
type Settings = typeof initial
const ranges = ['sensitivity', 'fov', 'scale', 'music', 'effects'] as const
const switches = ['invert', 'reduced', 'simple'] as const

function defaults(): Settings {
  return {
    ...initial,
    reduced:
      typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches,
    simple: typeof location !== 'undefined' && location.hash === '#lite',
  }
}

function read() {
  const values = defaults()
  try {
    const data = JSON.parse(localStorage.getItem(storageKey) ?? '{}')
    applyBindings(data?.bindings)
    for (const id of ranges) if (Number.isFinite(data[id])) values[id] = data[id]
    for (const id of switches) if (typeof data[id] === 'boolean') values[id] = data[id]
  } catch {
    return values
  }
  if (location.hash === '#lite') values.simple = true
  return values
}

export const preferences = defaults()

export function optionsMenu(onChange: () => void) {
  const panel = document.querySelector<HTMLDialogElement>('#preferences')
  const form = panel?.querySelector('form')
  const open = document.querySelector<HTMLButtonElement>('#options')
  const reset = document.querySelector<HTMLButtonElement>('#reset-options')
  if (!panel || !form || !open || !reset) throw new Error('Missing settings controls')
  const bindings = bindingEditor(panel, onChange)

  function input(id: keyof Settings) {
    const control = document.getElementById(id)
    if (!(control instanceof HTMLInputElement)) throw new Error('Missing control ' + id)
    return control
  }
  function show() {
    for (const id of ranges) {
      const meter = document.querySelector<HTMLOutputElement>('output[for="' + id + '"]')
      if (meter) meter.value = input(id).value + (id === 'fov' ? '°' : '%')
    }
  }
  function write(values: Settings) {
    for (const id of switches) input(id).checked = values[id]
    for (const id of ranges) input(id).value = String(values[id])
    show()
  }
  function use() {
    for (const id of ranges) preferences[id] = input(id).valueAsNumber
    for (const id of switches) preferences[id] = input(id).checked
    onChange()
  }
  open.onclick = () => {
    write(preferences)
    bindings.open()
    panel.showModal()
  }
  form.oninput = show
  reset.onclick = () => {
    if (!bindings.reset()) write(defaults())
  }
  form.onsubmit = () => {
    const saved = bindings.apply()
    use()
    try {
      localStorage.setItem(storageKey, JSON.stringify({ ...preferences, bindings: saved }))
    } catch {
      return
    }
  }
  write(read())
  use()
  open.disabled = false
}

export function viewAngle(fov: number) {
  return fov === initial.fov ? 1.12 : 2 * Math.atan((Math.tan((fov * Math.PI) / 360) * 9) / 16)
}
