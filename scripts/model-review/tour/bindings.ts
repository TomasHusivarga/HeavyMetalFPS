const controls = {
  forward: ['Forward', 'KeyW'],
  back: ['Back', 'KeyS'],
  left: ['Strafe left', 'KeyA'],
  right: ['Strafe right', 'KeyD'],
  sprint: ['Sprint', 'ShiftLeft'],
  crouch: ['Crouch', 'KeyC'],
  jump: ['Jump', 'Space'],
  rush: ['Rush', 'KeyQ'],
  map: ['Map', 'Tab'],
  fire: ['Fire', 'Mouse0'],
  aim: ['Aim', 'Mouse2'],
  reload: ['Reload', 'KeyR'],
  bash: ['Bash', 'KeyF'],
  jaw: ['Jawbreaker', 'Digit1'],
  shotgun: ['Shotgun', 'Digit2'],
  use: ['Use', 'KeyE'],
  mute: ['Mute audio', 'KeyM'],
} as const

export type Action = keyof typeof controls
type Bindings = Record<Action, string>
const actions = Object.keys(controls) as Action[]
const names = new Map(
  Object.entries({
    Mouse0: 'LMB',
    Mouse1: 'MMB',
    Mouse2: 'RMB',
    ShiftLeft: 'Shift',
    Tab: 'Tab',
    Space: 'Space',
    ArrowUp: '↑',
    ArrowDown: '↓',
    Minus: '-',
    Equal: '=',
    BracketLeft: '[',
    BracketRight: ']',
    Backslash: '\\',
    Semicolon: ';',
    Quote: "'",
    Comma: ',',
    Period: '.',
    Slash: '/',
    Backquote: '`',
  }),
)

function normalize(code: string) {
  return code === 'ShiftRight' ? 'ShiftLeft' : code
}

function accepted(code: unknown): code is string {
  return (
    typeof code === 'string' &&
    (names.has(code) || /^(Key[A-Z]|Digit[0-9]|Numpad[0-9])$/.test(code))
  )
}

export function defaultBindings(): Bindings {
  const bindings = {} as Bindings
  for (const id of actions) bindings[id] = controls[id][1]
  return bindings
}

let active = defaultBindings()
const lookup = new Map<string, Action>()

function readBindings(data: unknown) {
  const result = defaultBindings()
  if (!data || typeof data !== 'object') return result
  const used = new Set<string>()
  for (const id of actions) {
    const code = (data as Partial<Bindings>)[id]
    if (!accepted(code) || used.has(code)) return defaultBindings()
    result[id] = code
    used.add(code)
  }
  return result
}

export function applyBindings(data: unknown) {
  active = readBindings(data)
  lookup.clear()
  for (const id of actions) lookup.set(active[id], id)
}
applyBindings(active)

export function action(code: string) {
  return lookup.get(normalize(code))
}

export function changeBinding(draft: Bindings, id: Action, input: string) {
  const code = normalize(input)
  if (!accepted(code) || code === draft[id]) return
  const other = actions.find((key) => draft[key] === code)
  if (other) draft[other] = draft[id]
  draft[id] = code
  return other
}

type Layout = { get(code: string): string | undefined }
let layout: Layout | undefined

function label(code: string) {
  if (!/^(Mouse|Numpad|Arrow|Shift|Space|Tab)/.test(code)) {
    const key = layout?.get(code)
    if (key && /^[^\s\p{C}]$/u.test(key)) return key.toUpperCase()
  }
  return names.get(code) ?? code.replace(/^(Key|Digit)/, '').replace('Numpad', 'Num ')
}

export function bindingLabel(id: Action) {
  return label(active[id])
}

function button(text: string, id: string) {
  const control = document.createElement('button')
  control.type = 'button'
  control.textContent = text
  control.id = id
  return control
}

export function bindingEditor(panel: HTMLDialogElement, onChange: () => void) {
  const general = panel.querySelector<HTMLElement>('.channels')
  const title = panel.querySelector('h2')
  const cancelHint = panel.querySelector('footer span')
  if (!general || !title || !cancelHint) throw new Error('Missing settings sections')
  const tabs = document.createElement('div')
  tabs.className = 'settings-tabs'
  const options = button('General', 'general-tab')
  const keys = button('Key bindings', 'bindings-tab')
  tabs.append(options, keys)
  title.after(tabs)
  const cancel = button('Esc · Cancel', 'cancel-options')
  cancelHint.replaceWith(cancel)
  cancel.onclick = () => panel.close()

  const editor = document.createElement('div')
  editor.id = 'bindings'
  const list = document.createElement('div')
  list.className = 'binding-list'
  const note = document.createElement('div')
  note.id = 'binding-note'
  note.setAttribute('role', 'status')
  editor.append(note, list)
  general.after(editor)
  const buttons = new Map<Action, HTMLElement>()
  let draft = { ...active }
  let listening: Action | undefined

  function draw() {
    for (const [id, cap] of buttons) {
      cap.textContent = id === listening ? 'Press…' : label(draft[id])
      cap.parentElement?.toggleAttribute('data-listening', id === listening)
    }
  }
  function finish(message: string) {
    listening = undefined
    note.textContent = message
    draw()
  }
  const select = (showKeys: boolean) => {
    options.setAttribute('aria-pressed', String(!showKeys))
    keys.setAttribute('aria-pressed', String(showKeys))
    general.hidden = showKeys
    editor.hidden = !showKeys
    finish('Select an action, then press a key or mouse button. Shared inputs swap.')
  }
  options.onclick = () => select(false)
  keys.onclick = () => select(true)
  for (const id of actions) {
    const row = button(controls[id][0], `bind-${id}`)
    const cap = document.createElement('kbd')
    row.dataset.bind = id
    row.append(cap)
    list.append(row)
    buttons.set(id, cap)
    row.onclick = () => {
      row.focus({ preventScroll: true })
      listening = id
      note.textContent = `${controls[id][0]} · Press a key or mouse button. Esc cancels.`
      draw()
    }
  }

  function capture(id: Action, code: string) {
    if (!accepted(normalize(code))) {
      note.textContent = 'Unavailable input. Try another key or mouse button, or press Esc.'
      return
    }
    const other = changeBinding(draft, id, code)
    const describe = (key: Action) => `${controls[key][0]} · ${label(draft[key])}`
    finish(other ? `Swapped  ${describe(id)}  /  ${describe(other)}` : describe(id))
  }

  panel.addEventListener(
    'keydown',
    (event) => {
      if (event.repeat && ['Escape', 'Enter', 'Space'].includes(event.code)) {
        event.preventDefault()
        return
      }
      if (!listening) return
      event.stopPropagation()
      if (event.ctrlKey || event.altKey || event.metaKey || event.isComposing) {
        finish('Binding unchanged.')
        return
      }
      event.preventDefault()
      if (event.repeat) return
      if (event.code === 'Escape') finish('Binding unchanged.')
      else capture(listening, event.code)
    },
    true,
  )
  panel.addEventListener('mousedown', (event) => {
    if (listening) event.preventDefault()
  })
  panel.addEventListener('contextmenu', (event) => {
    if (!editor.hidden) event.preventDefault()
  })
  function mouse(event: MouseEvent) {
    if (!listening) return
    event.preventDefault()
    event.stopPropagation()
    if (event.target === cancel) finish('Binding unchanged.')
    else capture(listening, `Mouse${event.button}`)
  }
  panel.addEventListener('click', mouse, true)
  panel.addEventListener('auxclick', mouse, true)
  window.addEventListener('blur', () => {
    if (listening) finish('Binding unchanged.')
  })

  const keyboard = (navigator as Navigator & { keyboard?: { getLayoutMap(): Promise<Layout> } })
    .keyboard
  keyboard?.getLayoutMap?.().then(
    (map) => {
      layout = map
      draw()
      onChange()
    },
    () => {},
  )

  return {
    open() {
      draft = { ...active }
      select(false)
    },
    reset() {
      if (editor.hidden) return false
      draft = defaultBindings()
      finish('Default bindings restored. Apply to save.')
      return true
    },
    apply() {
      applyBindings(draft)
      return active
    },
  }
}
