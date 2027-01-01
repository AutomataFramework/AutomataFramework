import { withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
import { vec4 } from 'three/tsl'
import type { Node } from 'three/webgpu'
import type { ShaderSource } from '@automataframework/core/render'
import type { LookDefinition, LookState } from '../../src/look-definition/definition.ts'
import { createLook, modern, vintage } from '../../src/look.ts'
import { graphView } from '../../src/stage/frame/view.ts'
import { loadLooks } from '../../src/stage/look/load.ts'
import { selectLook3D } from '../../src/stage/pipeline-select/select.ts'
import { loadMaterials } from '../../src/material-draw/library.ts'
import { batchStore3D } from '../../src/geometry/batches.ts'
import { drawing3D } from '../../src/draw/draw.ts'
import { drawBox, drawCapsule } from '../../src/draw/commands.ts'
import { projection } from '../../src/cameras/camera.ts'
import { manifest } from '../lib/blockout/game.ts'
import { fixtureRenderer } from '../lib/renderer.ts'
import clay from '../../../../docs/examples/blue-clay.json' with { type: 'json' }

const flash: ShaderSource = {
  name: 'flash wash',
  features: [],
  parameters: [],
  inputs: [{ name: 'hit', type: 'f32' }],
  build({ input }) {
    const hit = input('hit') as Node<'float'>
    return { colour: vec4(hit, 0.15, hit.oneMinus(), 1) }
  },
}
const base = { ...clay, shading: 'unlit' }
const files = [
  { ...base, id: 'subject', nextPass: 'outline' },
  { ...base, id: 'outline', colour: '#0a1120', grow: 0.03, faces: 'back' },
  { ...base, id: 'hidden', nextPass: 'silhouette' },
  { ...base, id: 'silhouette', colour: '#ff7215', depth: { test: 'farther', write: false } },
  { ...base, id: 'pulse', nextPass: 'wash' },
  { ...base, id: 'wash', shader: 'flash' },
  {
    format: 1,
    kind: 'shader',
    id: 'flash',
    use: 'material',
    source: flash.name,
    fields: [{ id: 'hit', label: 'Hit', type: 'number', start: 0, per: 'instance' }],
  },
]
const read = async (path: string) => new Blob([JSON.stringify(files.find((file) => file.id + '.json' === path))])
const content = files.map(({ id, kind }) => ({ id, kind, path: id + '.json' }))
const width = 320,
  height = 200
const shot = {
  position3D: { x: 0, y: 0, z: 4 },
  target3D: { x: 0, y: 0, z: 0 },
  projection: { type: 'orthographic' as const, height: 2.6 },
}

export const board = (api: Api, preset: 'modern' | 'vintage') =>
  withOwner(api, async (owner) => {
    const graph = graphView(owner, [], () => 0)
    const looks = [createLook(modern), createLook(vintage)]
    const states = new Map<LookDefinition, LookState>()
    await loadLooks(states, looks, owner, graph.controls, undefined, null, read)
    const selection = selectLook3D(looks, states, preset, undefined, owner.gpu)
    selection.frame('low', false)
    const options = { manifest: { ...manifest, content }, read }
    const definitions = await loadMaterials(owner, options, [flash])
    const renderer = fixtureRenderer()
    const drawing = drawing3D(renderer, batchStore3D())
    await drawing.load(options, definitions)
    const matrix = projection(shot, [width, height], { left: 0, top: 0, right: width, bottom: height })
    async function sample(id: string, materialPasses: number, hit = 0) {
      const passes = selection.look3D().passes
      selection.setLook3D({ gridLines: 0, passes: { ...passes, low: { ...passes.low, materialPasses } } })
      graph.sync(selection, 'low')
      graph.controls.resize(width, height)
      drawing.begin()
      drawing.drawing.shot = shot
      drawing.drawing.background = '#c7d9e4'
      if (id === 'hidden')
        drawBox(renderer, {
          position3D: { x: 0, y: 0, z: 1 },
          scale3D: { x: 2.4, y: 2.3, z: 0.1 },
          color: '#687a89',
          shading: 'unlit',
        })
      drawCapsule(renderer, { material: id, position3D: shot.target3D, instanceUniforms: { hit } })
      const list = drawing.list(matrix, () => {})
      const pick = graph.draw(list, shot, { postSolid() {}, beforePresent() {} })
      const trace = graph.trace()
      const bytes = await graph.readScreen()
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      canvas.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(bytes), width, height), 0, 0)
      const pixel = (x: number) =>
        Array.from(bytes.slice(((height / 2) * width + x) * 4, ((height / 2) * width + x) * 4 + 3))
      return {
        png: canvas.toDataURL().split(',')[1]!,
        draws: trace.find((row) => row.node === 'forward')!.draws,
        dropped: trace.some((row) => row.node === 'materialPasses' && row.skipped),
        picked: (await pick.object(160.5 / width, 0.5))?.id,
        pickedEdge: (await pick.object(120.5 / width, 0.5))?.id,
        centre: pixel(160),
        edge: pixel(120),
        presented: Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new Uint8Array(bytes))), (byte) =>
          byte.toString(16).padStart(2, '0'),
        ).join(''),
      }
    }
    try {
      return {
        renderer: owner.gpu.api,
        width,
        height,
        frames: {
          off: await sample('subject', 0),
          'outline-hull': await sample('subject', 1),
          'wall-only': await sample('hidden', 0),
          'through-wall': await sample('hidden', 1),
          'instance-zero': await sample('pulse', 1, 0),
          'instance-flash': await sample('pulse', 1, 1),
        },
      }
    } finally {
      graph.controls.close()
    }
  })
