import { angles, studio } from './studio'

const roster = [
  ['snare', 'The Snare', 'Hook'],
  ['jaw-heavy', 'Jawbreaker', 'Armored brute'],
  ['reliquary', 'The Warden', 'Airborne casket'],
  ['kiln', 'Kilnback', 'Living mortar'],
  ['razorwire', 'Razorwing', 'Flying blades'],
  ['press', 'The Last Press', 'Boss'],
  ['double', 'Double Barrel', 'Shotgun'],
  ['nailgun', 'Railspike', 'Nailgun'],
  ['roadie', 'The Roadie', '3 m player'],
]

function element<T extends HTMLElement = HTMLElement>(parent: HTMLElement, selector: string) {
  const found = parent.querySelector<T>(selector)
  if (!found) throw new Error(`Missing armory element ${selector}`)
  return found
}

function player(panel: HTMLElement, files: Record<string, string>, signal: AbortSignal) {
  const songs = Object.keys(window.sounds).filter((key) => files[key])
  if (!songs.length) {
    panel.remove()
    return
  }
  const select = element<HTMLSelectElement>(panel, 'select')
  for (const [kind, label] of [
    ['music', 'Score'],
    ['ambience', 'Locations'],
    ['effect', 'Effects'],
  ]) {
    const group = document.createElement('optgroup')
    group.label = label
    for (const song of songs) {
      const item = window.sounds[song]
      if (item.kind === kind) group.append(new Option(item.title, song))
    }
    if (group.children.length) select.append(group)
  }
  const play = element(panel, 'button')
  let audio: HTMLAudioElement | undefined
  function stop() {
    const old = audio
    audio = undefined
    if (old) {
      old.onended = null
      old.onerror = null
      old.pause()
      old.removeAttribute('src')
      old.load()
    }
    play.textContent = 'Play'
  }
  select.onchange = stop
  signal.addEventListener('abort', stop)
  play.onclick = () => {
    if (audio) return stop()
    const track = new Audio(files[select.value])
    audio = track
    track.volume = 0.46
    track.onended = stop
    play.textContent = 'Stop'
    const failed = () => {
      if (audio !== track) return
      stop()
      play.textContent = 'Retry'
    }
    track.onerror = failed
    track.play().catch(failed)
  }
}

export function openLocker(files: Record<string, string>, closed: () => void): void {
  if (document.getElementById('locker')) return
  const previous = document.activeElement
  const models = roster.filter(([key]) => files[key])
  const root = document.createElement('div')
  root.id = 'locker'
  root.setAttribute('role', 'dialog')
  root.setAttribute('aria-modal', 'true')
  root.setAttribute('aria-label', 'Armory')
  root.innerHTML = `
    <header><strong>Armory</strong><span>From the workshop</span>
      <button data-close>Back <kbd>Esc</kbd></button>
    </header>
    <aside>
      <nav aria-label="Models"></nav>
      <label for="listen">Soundcheck</label><div class="deck"><select id="listen" aria-label="Soundcheck"></select><button>Play</button></div>
    </aside>
    <section>
      <div class="plate" aria-live="polite"><h2></h2><span></span></div>
      <div class="bay">
        <canvas aria-label="3D model inspection"></canvas>
        <output></output>
      </div>
      <footer>
        <span>Drag to orbit</span>
        <div class="views" role="group" aria-label="Angle"></div>
        <div class="zoom">
          <button aria-label="Zoom out">−</button>
          <button aria-label="Zoom in">+</button>
        </div>
      </footer>
    </section>`
  document.body.append(root)
  const controller = new AbortController()
  const { signal } = controller
  const canvas = element<HTMLCanvasElement>(root, 'canvas')
  const message = element(root, 'output')
  const back = element(root, '[data-close]')
  let viewer: ReturnType<typeof studio> | undefined
  let selected = -1
  function close() {
    if (signal.aborted) return
    controller.abort()
    viewer?.dispose()
    root.remove()
    if (previous instanceof HTMLElement && previous.isConnected)
      previous.focus({ preventScroll: true })
    closed()
  }
  back.onclick = close
  player(element(root, '.deck'), files, signal)
  const nav = element(root, 'nav')
  const choices = models.map(([key, title], index) => {
    const button = document.createElement('button')
    button.dataset.model = key
    const number = document.createElement('small')
    number.textContent = String(index + 1).padStart(2, '0')
    button.append(number, title)
    button.onclick = () => choose(index)
    nav.append(button)
    return button
  })

  async function choose(index: number) {
    const [key, title, role] = models[index]
    if (root.dataset.ready === key || (selected === index && root.hasAttribute('aria-busy'))) return
    selected = index
    delete root.dataset.ready
    root.setAttribute('aria-busy', 'true')
    choices.forEach((button, i) => {
      button.setAttribute('aria-pressed', String(i === index))
    })
    choices[index].focus({ preventScroll: true })
    choices[index].scrollIntoView({ block: 'nearest', inline: 'nearest' })
    element(root, 'h2').textContent = title
    element(root, '.plate span').textContent = role
    message.textContent = 'Loading…'
    try {
      viewer ??= studio(canvas)
      if (await viewer.load(files[key], key === 'double' || key === 'nailgun')) {
        message.textContent = ''
        root.dataset.ready = key
        root.removeAttribute('aria-busy')
      }
    } catch {
      root.removeAttribute('aria-busy')
      message.textContent = 'Model unavailable · Select again to retry'
    }
  }

  for (const [name, angle] of Object.entries(angles)) {
    const button = document.createElement('button')
    button.textContent = name
    button.dataset.angle = name
    button.onclick = () => viewer?.reset(angle)
    element(root, '.views').append(button)
  }
  root.querySelectorAll<HTMLButtonElement>('.zoom button').forEach((button, i) => {
    button.onclick = () => viewer?.magnify(i ? 1.2 : 1 / 1.2)
  })
  let x = 0
  let y = 0
  canvas.onpointerdown = (event) => {
    if (!event.isPrimary || event.button !== 0) return
    canvas.setPointerCapture(event.pointerId)
    x = event.clientX
    y = event.clientY
  }
  canvas.onpointermove = (event) => {
    if (!canvas.hasPointerCapture(event.pointerId) || !event.isPrimary) return
    viewer?.orbit(event.clientX - x, event.clientY - y)
    x = event.clientX
    y = event.clientY
  }
  canvas.onwheel = (event) => {
    event.preventDefault()
    viewer?.magnify(Math.exp(-Math.sign(event.deltaY) * 0.09))
  }
  window.addEventListener(
    'keydown',
    (event) => {
      event.stopImmediatePropagation()
      if (event.key === 'Escape') {
        event.preventDefault()
        close()
      } else if (event.key === 'Tab') {
        const controls = Array.from(root.querySelectorAll<HTMLElement>('button,select'))
        const at = controls.indexOf(document.activeElement as HTMLElement)
        event.preventDefault()
        controls[(at + (event.shiftKey ? -1 : 1) + controls.length) % controls.length].focus()
      } else if (models.length && !(event.target instanceof HTMLSelectElement)) {
        const delta = ['ArrowUp', 'ArrowLeft'].includes(event.key)
          ? -1
          : ['ArrowDown', 'ArrowRight'].includes(event.key)
            ? 1
            : 0
        if (delta) {
          event.preventDefault()
          choose((selected + delta + models.length) % models.length)
        }
      }
    },
    { capture: true, signal },
  )
  if (models.length) choose(0)
  else {
    message.textContent = 'No models available'
    element(root, 'footer').remove()
    back.focus()
  }
}
