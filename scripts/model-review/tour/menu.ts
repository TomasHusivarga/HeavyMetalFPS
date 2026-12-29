import { modelURI } from '../house/assets'
import type { Game } from '../house/rules'
import { type Career, earnings, openCareer } from '../survival/career'
import { type FinishId, finishes } from '../survival/finishes'
import { gear, rigs, supports } from '../survival/gear'
import { insignia } from '../survival/insignia'
import { type Difficulty, difficulties, formatTime, waveCount } from '../survival/run'
import { openLocker } from './locker'
import { workbench } from './workshop'

declare global {
  interface Window {
    rack: Record<string, string>
    sounds: Record<string, { kind: 'effect' | 'music' | 'ambience'; title: string }>
  }
}

export type Mode = 'survival' | 'house'
const button = (id: string) => document.querySelector<HTMLButtonElement>('#' + id)!
const field = (id: string) => document.getElementById(id)!

function loadout(career: Career) {
  const panel = document.querySelector<HTMLDialogElement>('#setup')!
  const open = button('loadout')
  const options = career.data
  function reflect() {
    open.innerHTML =
      '<small>Loadout</small>' +
      gear[options.starter][0] +
      ' <span>/</span> ' +
      difficulties[options.difficulty].name
    for (const row of panel.querySelectorAll<HTMLButtonElement>('[data-option]')) {
      const current =
        row.dataset.option === options.starter || row.dataset.option === options.difficulty
      row.setAttribute('aria-pressed', String(current))
    }
  }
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
        reflect()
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
      career.select({ starter: k, difficulty: options.difficulty })
    },
    (k) => insignia(k) + '<strong>' + rigs[k][0] + '</strong><span>' + rigs[k][1] + '</span>',
  )
  group(
    'difficulty',
    Object.keys(difficulties) as Difficulty[],
    (k) => {
      career.select({ starter: options.starter, difficulty: k })
    },
    (k) =>
      '<strong>' +
      difficulties[k].name +
      ' · ' +
      difficulties[k].reward +
      '× scrap</strong><span>' +
      descriptions[k] +
      '</span>',
  )
  reflect()
  open.onclick = () => {
    career.refresh()
    reflect()
    panel.showModal()
    starters[supports.indexOf(options.starter)].focus()
  }
  button('back').onclick = () => panel.close()
  return reflect
}

function runSummary(g: Game) {
  const r = g.run!
  const prizes = r.stages.filter((stage) => stage.claimed).map((stage) => stage.prize)
  const sides = prizes.length === 1 ? 'B-side' : 'B-sides'
  const duration = g.result === 'dead' ? 'lost' : 'until death'
  const cause =
    g.result === 'won'
      ? 'The Last Press is scrap.'
      : g.result === 'dead'
        ? 'Killed by ' + (r.killingBlow || 'the crowd') + '.'
        : difficulties[r.difficulty].name +
          (r.loops ? '  /  Encore ' + r.loops : '') +
          (r.boss ? '  /  Last Press' : '  /  Wave ' + (r.wave + 1) + ' of ' + waveCount(r))
  return (
    cause +
    '   •   ' +
    formatTime(g.time) +
    '   •   Lv ' +
    r.level +
    '\n' +
    r.kills +
    (r.kills === 1 ? ' kill   •   ' : ' kills   •   ') +
    r.manual +
    ' by hand   •   ' +
    r.peak +
    ' best chain' +
    '\n' +
    r.chests +
    (r.chests === 1 ? ' case   •   ' : ' cases   •   ') +
    r.hidden +
    ' / 4 vaults   •   ' +
    r.circuits.size +
    ' / 4 amps' +
    (g.result === 'playing' ? '   •   ' + earnings(r) + ' scrap at stake' : '') +
    (prizes.length ? `\n${sides} ${duration}   •   ${prizes.join(' + ')}` : '')
  )
}

export function navigation(
  load: (mode: Mode) => void,
  body: string,
  cannon: string,
  atlas: string,
) {
  const browse = button('tracks'),
    locker = button('armory'),
    restart = button('restart')
  const veil = field('veil'),
    story = field('story')
  const title = document.querySelector('h1')!
  const career = openCareer()
  const reflect = loadout(career)
  const showReward = workbench(career, cannon, atlas)
  const bench = button('workshop')
  const payout = field('payout')
  let mode: Mode = 'survival'
  browse.onclick = () => load(mode === 'survival' ? 'house' : 'survival')
  locker.onclick = () => {
    veil.inert = true
    openLocker({ ...window.rack, roadie: modelURI(body) }, () => {
      veil.inert = false
      locker.focus({ preventScroll: true })
    })
  }
  function displayFinishes(unlocked: FinishId[]) {
    const row = document.createElement('div')
    const heading = document.createElement('strong')
    heading.textContent = unlocked.length === 1 ? 'New finish' : 'New finishes'
    row.append(heading)
    for (const id of unlocked) {
      const { name, swatch } = finishes[id]
      const item = document.createElement('button')
      item.textContent = name
      item.setAttribute('aria-haspopup', 'dialog')
      item.style.setProperty('--swatch', swatch)
      item.onclick = () => {
        showReward(id)
        bench.click()
      }
      row.append(item)
    }
    payout.append(row)
  }
  function pay(g: Game) {
    payout.hidden = true
    const result = career.bank(g)
    if (result && g.run) {
      const { earned, unlocked } = result
      const bonus = difficulties[g.run.difficulty].reward
      payout.textContent =
        '+' +
        earned +
        ' scrap' +
        (bonus > 1 ? '  /  ' + bonus + '× ' + difficulties[g.run.difficulty].name : '')
      if (!career.persistent) payout.append(' · session only')
      if (unlocked.length) displayFinishes(unlocked)
      payout.hidden = false
      showReward(unlocked.at(-1))
      reflect()
    }
  }

  function resultSummary(g: Game) {
    const pause = g.result === 'playing',
      won = g.result === 'won'
    title.textContent = pause ? 'Paused' : won ? (g.run ? 'Set clear' : 'Track clear') : 'You died'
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
  }

  return {
    career,
    select(next: Mode) {
      mode = next
      const run = mode === 'survival'
      bench.disabled = browse.disabled = locker.disabled = true
      button('loadout').disabled = !run
      browse.textContent = run ? 'House Lights' : 'Survival'
      payout.hidden = true
      bench.hidden = button('loadout').hidden = !run
      reflect()
      showReward()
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
      bench.disabled = browse.disabled = locker.disabled = false
    },
    stopped(g: Game) {
      const pause = g.result === 'playing',
        won = g.result === 'won'
      resultSummary(g)
      pay(g)
      restart.hidden = false
      if (g.run) {
        field('track').textContent = g.run.loops ? 'Encore ' + g.run.loops : 'The Pit'
        restart.textContent = won ? 'New run' : 'Restart run'
      }
      bench.hidden = button('loadout').hidden = !g.run || pause
      veil.hidden = false
    },
  }
}
