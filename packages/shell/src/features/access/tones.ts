/** The short sounds the screens and a game's cues make: each its own pitch, so they can be told apart. */
export type Tone = 'move' | 'press' | 'back' | 'cue' | 'notice'

const pitches: Record<Tone, number[]> = {
  move: [660],
  press: [880],
  back: [440],
  cue: [523, 784],
  notice: [784, 523],
}
const noteMs = 90

/**
 * Plays tones through its own small Web Audio graph, made on the first tone (after a person's first touch or key).
 * `volume` is from 0 to 1; `side` pans the tone left or right. Nothing plays without Web Audio.
 */
export function createTones(volume: () => number) {
  let context: AudioContext | undefined
  return {
    play(tone: Tone, side?: 'left' | 'right'): void {
      const level = volume()
      if (level <= 0 || typeof AudioContext === 'undefined') return
      context ??= new AudioContext()
      const now = context.currentTime
      const pan = context.createStereoPanner()
      pan.pan.value = side === 'left' ? -0.8 : side === 'right' ? 0.8 : 0
      pan.connect(context.destination)
      for (const [index, pitch] of pitches[tone].entries()) {
        const start = now + (index * noteMs) / 1000
        const gain = context.createGain()
        gain.gain.setValueAtTime(0.0001, start)
        gain.gain.exponentialRampToValueAtTime(0.25 * level, start + 0.01)
        gain.gain.exponentialRampToValueAtTime(0.0001, start + noteMs / 1000)
        const note = context.createOscillator()
        note.frequency.value = pitch
        note.connect(gain).connect(pan)
        note.start(start)
        note.stop(start + noteMs / 1000)
      }
    },
  }
}
