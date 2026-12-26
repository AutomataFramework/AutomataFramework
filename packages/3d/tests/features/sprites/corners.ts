import { createSimulationHost, cross3D, normalize3D, type Billboard, type Vector3D } from '@automataframework/core'
import { unpackOwner } from '@automataframework/core/render'
import { withOwner, type Api } from '../../../../core/tests/lib/shader-fixture.ts'
import { drawSprite3D } from '../../../src/index.ts'
import { projection3D, project3D } from '../../../src/scene.ts'
import { drawing3D } from '../../../src/draw/draw.ts'
import { batchStore3D } from '../../../src/geometry/batches.ts'
import { fixtureRenderer } from '../../lib/renderer.ts'
import { scene } from '../shading/fixture.ts'
import { paint } from './pixels.ts'

const box = { left: 0, top: 0, right: 96, bottom: 96 }
const origin = { x: 0, y: 0, z: 0 }
const upright = { x: 0, y: 1, z: 0 }
const angle = 0.37
const rotation3D = { x: 0, y: 0, z: Math.sin(angle / 2), w: Math.cos(angle / 2) }

function expected(billboard: Billboard, eye: Vector3D, matrix: Float32Array<ArrayBuffer>) {
  const back = normalize3D(eye)
  const right = normalize3D(cross3D(upright, back))
  const horizontal = billboard === 'free' ? { x: Math.cos(angle), y: Math.sin(angle), z: 0 } : right
  const vertical =
    billboard === 'free'
      ? { x: -Math.sin(angle), y: Math.cos(angle), z: 0 }
      : billboard === 'camera'
        ? cross3D(back, right)
        : upright
  return [-1, 1].flatMap((x) =>
    [-1, 1].map((y) => {
      const part = (key: keyof Vector3D) => horizontal[key] * x * 0.8 + vertical[key] * y * 0.4
      return project3D(matrix, box, { x: part('x'), y: part('y'), z: part('z') })
    }),
  )
}

export async function corners(api: Api) {
  return withOwner(api, async (owner) => {
    using host = createSimulationHost()
    const renderer = fixtureRenderer(host)
    const drawing = drawing3D(renderer, batchStore3D())
    await paint(drawing)
    const { graph, view } = scene(owner, 'plain')
    async function pose(position3D: Vector3D, billboard: Billboard) {
      const camera = { ...view.camera, position3D, projection: { type: 'perspective' as const, fieldOfView: 50 } }
      const matrix = projection3D(camera, [96, 96], box)
      drawing.begin()
      drawSprite3D(renderer, 'atlas', {
        position3D: origin,
        rotation3D,
        billboard,
        pixelsPerUnit: 1.25,
        filter: 'nearest',
        owner: 321,
      })
      graph.run({ ...view, camera, draws: drawing.list(matrix, () => {}) })
      const ids = unpackOwner(await owner.read(owner.targets.get('owner')))
      const pixels = await owner.read(owner.targets.get('screen'))
      const points: { x: number; y: number }[] = []
      const colours = new Set<string>()
      for (const [index, id] of ids.entries())
        if (id === 321) {
          points.push({ x: (index % 96) + 0.5, y: Math.floor(index / 96) + 0.5 })
          colours.add(pixels.slice(index * 4, index * 4 + 3).join(','))
        }
      const errors = expected(billboard, position3D, matrix).map((corner) =>
        Math.min(...points.map((point) => Math.hypot(point.x - corner.x, point.y - corner.y))),
      )
      return { position3D, billboard, errors, colours: [...colours].toSorted() }
    }
    const results = []
    for (const eye of [
      { x: 0, y: 0, z: 3 },
      { x: 2, y: 1.7, z: 2.2 },
      { x: -1.5, y: 2, z: 2.6 },
    ])
      for (const mode of ['free', 'y', 'camera'] as const)
        // oxlint-disable-next-line no-await-in-loop -- the poses share attachments
        results.push(await pose(eye, mode))
    graph.destroy()
    return results
  })
}
