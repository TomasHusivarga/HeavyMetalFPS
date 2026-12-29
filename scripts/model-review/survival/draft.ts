import {
  type Choice,
  capacity,
  description,
  isRelic,
  isRig,
  type Reward,
  upgradeLabel,
} from './gear.ts'
import { insignia } from './insignia.ts'
import type { Run } from './run.ts'

const labels: Record<Reward, string> = {
  level: 'Level up',
  treasure: 'Gold case',
  vault: 'Vault cracked',
  amp: 'Amp online',
}

function offerCard(r: Run, key: Choice, index: number) {
  const button = document.createElement('button')
  const tier = key in r.rank ? r.rank[key as keyof Run['rank']] + 1 : 0
  const evolve = isRig(key) && tier === 4
  const category = evolve
    ? 'Evolution'
    : isRelic(key)
      ? 'Relic'
      : tier
        ? isRig(key)
          ? 'Auto rig'
          : 'Suit mod'
        : 'Bonus'
  const level = tier ? '  /  ' + tier + ' of ' + capacity(key as keyof Run['rank']) : ''
  button.dataset.card = key
  button.classList.toggle('rare', evolve || isRelic(key))
  button.innerHTML =
    '<small><kbd>' +
    (index + 1) +
    '</kbd>' +
    category +
    level +
    '</small>' +
    insignia(key) +
    '<strong>' +
    upgradeLabel(key, tier) +
    '</strong><span>' +
    description(key, tier, r.boost) +
    '</span>'
  return button
}

export function selection(choose: (index: number) => void, shuffle: () => void) {
  const panel = document.querySelector<HTMLDialogElement>('#draft')!
  const cards = document.getElementById('cards')!
  const roll = document.querySelector<HTMLButtonElement>('#reroll')!
  panel.oncancel = (e) => e.preventDefault()
  roll.onclick = shuffle
  return {
    show(r: Run) {
      const offer = r.offer
      if (!offer) return
      document.getElementById('reward-title')!.textContent = labels[offer.type]
      document.getElementById('reward-source')!.textContent = 'Level ' + r.level + '   /   Pick one'
      document.getElementById('reward-hint')!.textContent = offer.next
        ? 'Another pick waiting'
        : 'Rank 3 rigs evolve in cases, vaults and amps.'
      roll.textContent = 'R   /   Reroll × ' + r.rerolls
      roll.disabled = !r.rerolls
      cards.replaceChildren(
        ...offer.cards.map((key, i) => {
          const button = offerCard(r, key, i)
          button.onclick = () => choose(i)
          return button
        }),
      )
      if (!panel.open) panel.showModal()
      cards.querySelector('button')?.focus({ preventScroll: true })
    },
    exhausted() {
      roll.disabled = true
      roll.textContent = 'No new options'
    },
    close: () => panel.close(),
  }
}
