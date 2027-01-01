import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { contentValue, emitter, particlesAt2D, particlesAt3D } from '../../../src/index.ts'

export function replay() {
  const source = JSON.parse(readFileSync(new URL('../../../../../docs/examples/sparks.json', import.meta.url), 'utf8'))
  const file = contentValue(emitter, source)
  Object.defineProperty(file, 'gpu', {
    get() {
      throw Error('CPU sampling read gpu')
    },
  })
  const bits = new Float64Array(1)
  const bytes = new Uint8Array(bits.buffer)
  const digest = createHash('sha256')
  for (let index = 0; index < 1000; index++) {
    const time = { startTick: 7, tick: 6 + (index % 40), tickProgress: Math.floor(index / 40) / 25 }
    for (const sample of [particlesAt2D, particlesAt3D]) {
      const particles = sample(file, time)
      digest.update(
        JSON.stringify(particles, (_, value) => {
          if (typeof value !== 'number') return value
          bits[0] = value
          digest.update(bytes)
          return value
        }),
      )
    }
  }
  return digest.digest('hex')
}
if (import.meta.main) console.log(replay())
