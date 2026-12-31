import type { SoundFile } from '../audio-content/sound.ts'
import type { SoundSource } from '../audio-content/sources.ts'
import { hashText } from '../lib/hash-json.ts'
import { seededRandom } from '../numbers/random.ts'

type Pool = Extract<SoundSource, { type: 'randomizer' }>['pool']
function choose(pool: Pool, previous: string | undefined, random: () => number) {
  const choices = pool.length > 1 ? pool.filter(({ id }) => id !== previous) : pool
  let point = random() * choices.reduce((sum, row) => sum + (row.weight ?? 1), 0)
  for (const row of choices) {
    point -= row.weight ?? 1
    if (point < 0) return row
  }
  return choices.at(-1)!
}

type Stem = Extract<SoundSource, { type: 'synchronized' }>['stems'][number]
type Clip = {
  controls: Stem[]
  id: string
  buffer: AudioBuffer
  bus: string | undefined
  at: number
  duration: number
  rate: number
  gain: number
  loop?: SoundFile['loop']
  fadeIn: number
  fadeOut: number
}
export type SoundPlan = { clips: Clip[]; duration: number; loopAt?: number; overlap?: number }

function crossfade(outgoing: Clip[], end: number, incoming: Clip[], seconds: number) {
  const ending = outgoing.filter((clip) => Math.abs(clip.at + clip.duration - end) < 1e-9)
  const starting = incoming.filter((clip) => clip.at === incoming[0]!.at)
  const fade = Math.min(seconds, ...[...ending, ...starting].map((clip) => clip.duration / 2))
  for (const clip of ending) clip.fadeOut = fade
  return fade
}

type Playlist = Extract<SoundSource, { type: 'playlist' }>
function ordered(source: Playlist, random: () => number) {
  const order = [...source.sounds]
  if (source.order === 'shuffle') {
    for (let index = order.length - 1; index > 0; index--) {
      const other = Math.floor(random() * (index + 1))
      ;[order[index], order[other]] = [order[other]!, order[index]!]
    }
  }
  return order
}
function dice(root: string, tick: number) {
  return seededRandom(Number(BigInt.asIntN(32, hashText('audio/' + root + '/' + tick))))
}
export function playlistOrder(source: Playlist, id: string, seed: number) {
  return ordered(source, dice(id, seed)).map((row) => row.sound)
}

/** Keep only the last entry of each pool. No audio choice consumes the game's dice. */
export function soundPlanner(
  definitions: ReadonlyMap<string, SoundFile>,
  buffer: (id: string) => AudioBuffer | undefined,
  previous: Map<string, string>,
) {
  return (root: string, tick: number, speed = 1, track = false): SoundPlan | undefined => {
    const random = dice(root, tick)
    const spread = (width = 0) => 1 + (random() * 2 - 1) * width
    const chosen = new Map<string, string>()
    const clips: Clip[] = []
    const plan: SoundPlan = { clips, duration: 0 }
    const controls: Stem[] = []
    let cursor = 0
    const ancestors = new Set<string>()

    function append(id: string, rate: number, volume: number, route?: string): boolean {
      if (ancestors.has(id)) return false
      const definition = definitions.get(id)
      const gain = volume * (definition?.gain ?? 1)
      const bus = route ?? definition?.bus
      const source = definition?.source
      if (!source) {
        const samples = buffer(id)
        if (!samples || !(rate > 0)) return false
        clips.push({
          id,
          buffer: samples,
          bus,
          at: cursor,
          controls: [...controls],
          duration: samples.duration / rate,
          rate,
          gain: track && id === root ? 1 : gain,
          ...(definition?.loop && { loop: definition.loop }),
          fadeIn: 0,
          fadeOut: 0,
        })
        cursor += samples.duration / rate
        return true
      }
      ancestors.add(id)
      let ok: boolean
      if (source.type === 'randomizer') {
        const entry = choose(source.pool, chosen.get(id) ?? previous.get(id), random)
        chosen.set(id, entry.id)
        ok = append(entry.sound, rate * spread(source.pitchSpread), gain * spread(source.gainSpread), bus)
      } else if (source.type === 'synchronized') {
        const at = cursor
        let end = at
        for (const stem of source.stems) {
          cursor = at
          if (stem.quality) controls.push(stem)
          if (!append(stem.sound, rate, gain * (stem.gain ?? 1), bus)) return false
          if (stem.quality) controls.pop()
          end = Math.max(end, cursor)
        }
        cursor = end
        ok = end > at
      } else if (source.type === 'interactive') {
        const first = source.clips.find((clip) => clip.id === source.start)
        ok = !!first && append(first.sound, rate, gain, bus)
      } else {
        const order = ordered(source, random)
        const start = clips.length
        ok = true
        for (const entry of order) {
          const index = clips.length
          if (!append(entry.sound, rate, gain, bus)) return false
          if (index > start) {
            const incoming = clips.slice(index)
            const previousEnd = incoming[0]!.at
            const fade = crossfade(clips.slice(start, index), previousEnd, incoming, source.fadeSeconds ?? 0)
            for (const clip of incoming) {
              if (clip.at === previousEnd) clip.fadeIn = fade
              clip.at -= fade
            }
            cursor -= fade
          }
          if (plan.loopAt !== undefined) break
        }
        if (source.loop && plan.loopAt === undefined) {
          plan.loopAt = start
          const cycle = clips.slice(start)
          plan.overlap = crossfade(cycle, cursor, cycle, source.fadeSeconds ?? 0)
        }
      }
      ancestors.delete(id)
      return ok
    }
    if (!append(root, speed, 1) || !clips.length) return
    for (const [id, entry] of chosen) previous.set(id, entry)
    plan.duration = cursor
    return plan
  }
}
