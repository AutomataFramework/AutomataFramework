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

type Clip = {
  id: string
  buffer: AudioBuffer
  bus: string | undefined
  at: number
  duration: number
  rate: number
  gain: number
  fadeIn: number
  fadeOut: number
}
export type SoundPlan = { clips: Clip[]; loopAt?: number; overlap?: number }

function crossfade(left: Clip, right: Clip, seconds: number) {
  const fade = Math.min(seconds, left.duration / 2, right.duration / 2)
  left.fadeOut = fade
  return fade
}

/** Keep only the last entry of each pool. No audio choice consumes the game's dice. */
export function soundPlanner(
  definitions: ReadonlyMap<string, SoundFile>,
  buffer: (id: string) => AudioBuffer | undefined,
  previous: Map<string, string>,
) {
  return (root: string, tick: number, speed = 1): SoundPlan | undefined => {
    const random = seededRandom(Number(BigInt.asIntN(32, hashText('audio/' + root + '/' + tick))))
    const spread = (width = 0) => 1 + (random() * 2 - 1) * width
    const chosen = new Map<string, string>()
    const clips: Clip[] = []
    const plan: SoundPlan = { clips }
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
          at: 0,
          duration: samples.duration / rate,
          rate,
          gain,
          fadeIn: 0,
          fadeOut: 0,
        })
        return true
      }
      ancestors.add(id)
      let ok: boolean
      if (source.type === 'randomizer') {
        const entry = choose(source.pool, chosen.get(id) ?? previous.get(id), random)
        chosen.set(id, entry.id)
        ok = append(entry.sound, rate * spread(source.pitchSpread), gain * spread(source.gainSpread), bus)
      } else {
        const order = [...source.sounds]
        if (source.order === 'shuffle') {
          for (let index = order.length - 1; index > 0; index--) {
            const other = Math.floor(random() * (index + 1))
            ;[order[index], order[other]] = [order[other]!, order[index]!]
          }
        }
        const start = clips.length
        ok = true
        for (const entry of order) {
          const index = clips.length
          if (!append(entry.sound, rate, gain, bus)) return false
          if (index > start) clips[index]!.fadeIn = crossfade(clips[index - 1]!, clips[index]!, source.fadeSeconds ?? 0)
          if (plan.loopAt !== undefined) break
        }
        if (source.loop && plan.loopAt === undefined) {
          plan.loopAt = start
          plan.overlap = crossfade(clips.at(-1)!, clips[start]!, source.fadeSeconds ?? 0)
        }
      }
      ancestors.delete(id)
      return ok
    }
    if (!append(root, speed, 1) || !clips.length) return
    for (const [id, entry] of chosen) previous.set(id, entry)
    let end = 0
    for (const clip of clips) {
      clip.at = end - clip.fadeIn
      end = clip.at + clip.duration
    }
    return plan
  }
}
