import { expect, test } from 'bun:test'
import {
  createEngine,
  createSimulation,
  hashState,
  position2D,
  restoreState,
  serialize,
  step,
} from '@automataframework/core'
import { clip2D, clipPicture2D, module2D, playClip2D, sprite2D, spriteStyle2D } from '../src/index.ts'

const walk = {
  format: 1,
  id: 'walk',
  kind: 'clip2D',
  loop: true,
  frames: [
    { id: 'left', picture: 'boot', ticks: 2 },
    { id: 'right', picture: 'shoe', ticks: 3 },
  ],
  markers: [{ id: 'foot', frame: 'left', name: 'step' }],
}
const stop = { ...walk, id: 'stop', loop: false }
const manifest = {
  format: 1,
  id: 'game',
  name: 'Game',
  size: [64, 64],
  languages: ['en'],
  start: 'play',
  assets: [],
  content: [walk, stop].map(({ id, kind }) => ({ id, kind, path: 'content/' + id + '.json' })),
}
const read = async (path: string) =>
  new TextEncoder().encode(JSON.stringify(path === 'automata.json' ? manifest : path.includes('walk') ? walk : stop))

test('a clip holds each picture for its ticks and replays from a saved tick to the same hash', async () => {
  const { plan, content } = await createEngine().add(module2D()).build({ read })
  using simulation = createSimulation(plan, content, { players: 1, seed: 2 })
  const style = {
    pivot: [0, 1],
    flipY: true,
    shading: 'lit',
    material: 'cloth',
    normalMap: 'folds',
    castsShadow: true,
    owner: 23,
    shader: 'fade',
    params: { amount: 0.8 },
  } as const
  const actor = simulation.spawn(position2D, sprite2D({ id: 'boot' }), spriteStyle2D(style))
  expect(actor.get(sprite2D)).toEqual({ id: 'boot', frame: -1, scale: 1, rotation: 0, flipX: false, alpha: 1 })
  expect(clipPicture2D(simulation, actor)).toBeUndefined()
  step(simulation, [])
  playClip2D(simulation, actor, 'walk')
  const saved = JSON.parse(JSON.stringify(serialize(simulation)))
  function advance() {
    const [entity] = simulation.query(sprite2D)
    expect(entity!.get(spriteStyle2D)).toEqual(style)
    const pictures = Array.from({ length: 8 }, () => {
      const picture = clipPicture2D(simulation, entity!)
      step(simulation, [])
      return picture
    })
    expect(pictures).toEqual(['boot', 'boot', 'shoe', 'shoe', 'shoe', 'boot', 'boot', 'shoe'])
    return hashState(simulation)
  }
  const hash = advance()
  restoreState(saved, simulation)
  expect(advance()).toBe(hash)
  const [restored] = simulation.query(sprite2D)
  playClip2D(simulation, restored!, 'stop')
  expect(clipPicture2D(simulation, restored!)).toBe('boot')
  for (let tick = 0; tick < 6; tick++) step(simulation, [])
  expect(clipPicture2D(simulation, restored!)).toBe('shoe')
  expect(() => playClip2D(simulation, restored!, 'missing')).toThrow('missing')
  expect(clipPicture2D(simulation, restored!)).toBe('shoe')
})

test('clips need unique frames, positive whole ticks and markers on known frames', () => {
  const [first] = walk.frames
  for (const frames of [[], [first, first], [{ ...first, ticks: 0 }], [{ ...first, ticks: 1.5 }], [walk.frames[1]]])
    expect(clip2D.schema.safeParse({ ...walk, frames }).success).toBe(false)
})
