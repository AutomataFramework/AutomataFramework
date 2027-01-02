import { outlineChoice } from '../finish.ts'
import { lateCards } from '../late.ts'
import { filmLength, filmOffset } from '../../shaders/shared/layout.ts'
import { automataLook } from '../../shaders/plain/automata.ts'
import automataPalette from '@automataframework/core/presets/palettes/automata56.json' with { type: 'json' }
import type { RenderOwner } from '@automataframework/core/render'
import type { BuiltScene } from '../../draw/list.ts'
import { batchStore3D } from '../../geometry/batches.ts'
import { plainMeshes3D } from '../../surfaces/plain.ts'
import { plainLook } from '../../shaders/plain/look.ts'
import { clearSplats } from './scene.ts'
import { screenNode } from './screen.ts'
import type { RenderNode } from '../types.ts'
export { plainFigures } from '../../figure-draw/render/pass.ts'
export function plainNodes(
  owner: RenderOwner,
  scene: BuiltScene | null,
  palette = false,
  edges = palette,
  seams = false,
  outline?: import('../../appearance/types.ts').LookSettings['outline'],
): RenderNode[] {
  const { targets } = owner
  const meshes = plainMeshes3D()
  meshes.open(batchStore3D(), scene)
  targets.add('colour', { format: 'rgba8unorm' })
  targets.add('owner', { format: 'rgba8unorm' })
  targets.add('depth', { format: 'depth24plus' })
  targets.add('screen', { format: 'rgba8unorm' })
  const film = new Float32Array(filmLength * 4)
  const features = edges ? (seams ? ['EDGES', 'SEAMS'] : ['EDGES']) : []
  const inputs = {
    colour: 'colour',
    ...(edges && { depth: 'depth', owners: 'owner', film }),
    ...(palette && {
      values: new Float32Array([
        92,
        140,
        186,
        224,
        255,
        ...automataPalette.colours.map((hex) => Number.parseInt(hex.slice(1), 16)),
      ]),
    }),
  }
  const clear: [number, number, number, number] = [0, 0, 0, 1]
  return [
    {
      name: 'forward',
      reads: [],
      writes: ['colour', 'owner', 'depth'],
      update({ draws, camera }) {
        if (edges) {
          const { x, y, z } = camera.position3D
          film.set([x, y, z], filmOffset.eye)
          film.set(draws.projection, filmOffset.projection)
        }
        Object.assign(clear, draws.solid.background)
        const built = meshes.draw(draws.projection, camera.position3D)
        if (built.length) draws.solid = { ...draws.solid, draws: [...built, ...draws.solid.draws] }
      },
      build(context) {
        const images = context.scene({ name: 'forward', draws: 'solid', outputs: ['owner'], clear })
        context.scene(clearSplats)
        return images
      },
      destroy: meshes.close,
    },
    screenNode({
      name: 'present',
      source: palette ? automataLook : plainLook,
      output: 'screen',
      inputs,
      choice: outlineChoice(features, outline),
    }),
    lateCards('present', 'screen'),
  ]
}
