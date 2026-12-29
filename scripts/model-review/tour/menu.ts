import type { Game } from '../house/rules'
import { modelURI } from '../house/assets'
import { gear, rigs, supports, type Support } from '../survival/gear'
import { difficulties, formatTime, type Difficulty } from '../survival/run'
import { insignia } from '../survival/insignia'
import { openLocker } from './locker'

declare global {
  interface Window {
    rack: Record<string, string>
    sounds: Record<string, { kind: 'effect' | 'music' | 'ambience'; title: string }>
  }
}

export type Mode = 'survival' | 'house'
const button = (id: string) => document.querySelector<HTMLButtonElement>('#' + id)!
const field = (id: string) => document.getElementById(id)!

function loadout() {
  const panel = document.querySelector<HTMLDialogElement>('#setup')!
  const open = button('loadout')
  const options = { starter: 'driver' as Support, difficulty: 'loud' as Difficulty }
  function group<T extends string>(
    id: string,
    keys: readonly T[],
    select: (key: T) => void,
    describe: (key: T) => string,
  ) {
    const buttons = keys.map((key) => {
      const choice = document.createElement('button')
      choice.dataset.option = key
      choice.innerHTML = describe(key)
      choice.onclick = () => {
        select(key)
        for (const other of buttons) other.setAttribute('aria-pressed', String(other === choice))
        open.innerHTML =
          '<small>Loadout</small>' +
          gear[options.starter][0] +
          ' <span>/</span> ' +
          difficulties[options.difficulty].name
      }
      field(id).append(choice)
      return choice
    })
    return buttons
  }
  const descriptions = {
    road: 'Smaller packs, lighter hits',
    loud: 'Full crowd, full damage',
    brutal: 'Larger packs, harder hits',
  }
  const starters = group(
    'rigs',
    supports,
    (k) => {
      options.starter = k
    },
    (k) => insignia(k) + '<strong>' + rigs[k][0] + '</strong><span>' + rigs[k][1] + '</span>',
  )
  const levels = group(
    'difficulty',
    Object.keys(difficulties) as Difficulty[],
    (k) => {
      options.difficulty = k
    },
    (k) => '<strong>' + difficulties[k].name + '</strong><span>' + descriptions[k] + '</span>',
  )
  starters[0].click()
  levels[1].click()
  open.onclick = () => {
    panel.showModal()
    starters[supports.indexOf(options.starter)].focus()
  }
  button('back').onclick = () => panel.close()
  return options
}

function runSummary(g: Game) {
  const r = g.run!
  const cause =
    g.result === 'won'
      ? 'The Last Press is scrap.'
      : g.result === 'dead'
        ? 'Killed by ' + (r.killingBlow || 'the crowd') + '.'
        : difficulties[r.difficulty].name + '  /  Wave ' + (r.wave + 1) + ' of 12'
  return (
    cause +
    '   •   ' +
    formatTime(g.time) +
    '   •   Lv ' +
    r.level +
    '\n' +
    r.kills +
    ' kills   •   ' +
    r.manual +
    ' by hand   •   ' +
    r.peak +
    ' best chain' +
    '\n' +
    r.chests +
    ' cases   •   ' +
    r.hidden +
    ' / 4 vaults   •   ' +
    r.bank +
    ' scrap'
  )
}

export function navigation(load: (mode: Mode) => void, body: string) {
  const browse = button('tracks'),
    locker = button('armory'),
    restart = button('restart')
  const veil = field('veil'),
    story = field('story')
  const title = document.querySelector('h1')!
  const options = loadout()
  let mode: Mode = 'survival'
  browse.onclick = () => load(mode === 'survival' ? 'house' : 'survival')
  locker.onclick = () => {
    veil.inert = true
    openLocker({ ...window.rack, roadie: modelURI(body) }, () => {
      veil.inert = false
      locker.focus({ preventScroll: true })
    })
  }
  return {
    options,
    select(next: Mode) {
      mode = next
      const run = mode === 'survival'
      browse.disabled = locker.disabled = button('loadout').disabled = true
      browse.textContent = run ? 'House Lights' : 'Survival'
      button('loadout').hidden = !run
      restart.hidden = true
      restart.textContent = run ? 'Restart run' : 'Restart level'
      veil.hidden = false
      veil.dataset.mode = mode
      field('track').textContent = run ? 'The Pit' : 'Track 01'
      title.textContent = run ? 'Survival' : 'House Lights'
      document.title = 'Dead Air • ' + title.textContent
      story.textContent = run
        ? 'Twelve waves. Eight minutes. Then the Last Press.\nAim your gun. Your rig fires on its own.'
        : 'You cut the power. The crowd vanished.\nThe applause never stopped.\n\nFind the breaker and ride the stage lift down.'
    },
    ready() {
      browse.disabled = locker.disabled = button('loadout').disabled = false
    },
    stopped(g: Game) {
      const pause = g.result === 'playing',
        won = g.result === 'won'
      title.textContent = pause
        ? 'Paused'
        : won
          ? g.run
            ? 'Set clear'
            : 'Track clear'
          : 'You died'
      story.textContent = g.run
        ? runSummary(g)
        : pause
          ? 'The hall is waiting.'
          : (won
              ? 'Below the stage, someone is counting you in.'
              : 'The crowd calls for an encore.') +
            '\n\n' +
            g.foes.filter((f) => f.hp <= 0).length +
            ' / ' +
            g.foes.length +
            ' killed     •     ' +
            Math.floor(g.time) +
            's     •     Secret ' +
            Number(g.secret) +
            ' / 1'
      restart.hidden = false
      button('loadout').hidden = !g.run || pause
      veil.hidden = false
    },
  }
}
