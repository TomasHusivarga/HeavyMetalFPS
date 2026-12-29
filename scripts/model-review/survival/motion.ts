import { preferences } from '../tour/preferences.ts'

export function motionPreference() {
  const media =
    typeof matchMedia === 'undefined' ? null : matchMedia('(prefers-reduced-motion: reduce)')
  return () => preferences.reduced || !!media?.matches
}

export function sceneryClock() {
  const reduced = motionPreference()
  let last = 0
  let time = 0
  return (now: number) => {
    if (now < last) last = time = 0
    if (!reduced()) time += now - last
    last = now
    return time
  }
}
