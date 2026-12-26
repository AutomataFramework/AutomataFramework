import type { SoundSource } from '../audio-content/sources.ts'
import type { TrackOptions } from '../requests/queue.ts'
export type Interactive = Extract<SoundSource, { type: 'interactive' }>
export function clipOptions(score: Interactive, sound: string, first: boolean): TrackOptions {
  return {
    tempo: score.tempo,
    transitions: score.transitions,
    layers: [{ sound, gain: 1 }],
    ...(first && { fadeSeconds: 0 }),
  }
}
export type Part = { id: string; origin: number; duration: number }

export function change(part: Part | undefined, id: string, options: TrackOptions, now: number) {
  const rows = options.transitions?.filter((row) => row.to === id)
  const row = part && (rows?.find(({ from }) => from === part.id) ?? rows?.find(({ from }) => from === '*'))
  if (!part || !row) return { at: now, options }
  const beat = options.tempo ? 60_000 / options.tempo.beatsPerMinute / 1000 : 0
  const period =
    row.at === 'end'
      ? part.duration
      : row.at === 'beat'
        ? beat
        : row.at === 'bar'
          ? beat * (options.tempo?.beatsPerBar ?? 0)
          : 0
  const at = period > 0 ? part.origin + (Math.floor((now - part.origin) / period) + 1) * period : now
  return {
    at,
    stinger: row.stinger,
    options: row.fadeBeats === undefined ? options : { ...options, fadeSeconds: beat * row.fadeBeats },
  }
}
