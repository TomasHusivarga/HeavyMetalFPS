import type { Cue } from './simulation/duel.ts'
export function createAudio(files: Partial<Record<Cue, string>>) {
  const playingSounds = new Set<HTMLAudioElement>()
  let muted = false
  const sounds = Object.fromEntries(
    Object.entries(files).map(([name, url]) => [name, new Audio(url)]),
  )
  function sound(name: Cue, start: number, volume: number, speed = 1) {
    if (muted || !sounds[name]) return
    const audio = sounds[name].cloneNode() as HTMLAudioElement
    audio.volume = volume
    audio.currentTime = start
    audio.playbackRate = speed
    audio.preservesPitch = false
    playingSounds.add(audio)
    audio.onended = () => playingSounds.delete(audio)
    audio.play().catch(() => playingSounds.delete(audio))
  }

  return {
    sound,
    get muted() {
      return muted
    },
    toggle() {
      muted = !muted
      for (const audio of playingSounds) audio.muted = muted
    },
  }
}
