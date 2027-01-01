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
  { ...clay, id: 'grown', shading: 'lit', grow: 0.08 },
  { ...base, id: 'flat', grow: 0.08 },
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
    async function sample(id: string, materialPasses: number, hit = 0, skinned = false) {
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
      if (id === 'flat') {
        const subject = list.solid.draws[0]!
        const vertices = subject.geometry.vertices.slice()
        for (let offset = 3; offset < vertices.length; offset += 11) vertices.fill(0, offset, offset + 3)
        subject.geometry = { ...subject.geometry, vertices }
      }
      if (skinned) {
        const subject = list.solid.draws.at(-1)!
        const vertices = subject.geometry.vertices.slice()
        // Only the posed mesh covers the centre pixel.
        for (let offset = 0; offset < vertices.length; offset += 11) vertices[offset]! -= 1
        const skin = new Float32Array((vertices.length / 11) * 8)
        for (let index = 0; index < skin.length; index += 8) skin[index + 4] = 1
        subject.geometry = { ...subject.geometry, vertices, skin }
        subject.joints = Float32Array.of(1, 0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0)
      }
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
    async function stationaryMotion() {
      const temporal = selectLook3D(looks, states, 'modern')
      const passes = modern.passes
      const medium = { ...passes.medium, resolutionScale: 1, clusteredLights: false, refraction: false } as const
      temporal.frame('medium', false)
      temporal.setLook3D({ gridLines: 0, jitter: false, passes: { ...passes, medium } })
      graph.sync(temporal, 'medium')
      graph.controls.resize(width, height)
      const draw = () => {
        drawing.begin()
        drawing.drawing.shot = shot
        drawCapsule(renderer, { material: 'grown', position3D: shot.target3D })
        graph.draw(
          drawing.list(matrix, () => {}),
          shot,
          { postSolid() {}, beforePresent() {} },
        )
      }
      draw()
      draw()
      const bytes = await owner.read(owner.targets.get('velocity'))
      const motion = new Uint16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 2)
      const frame = await graph.read()
      let samples = 0,
        moving = 0
      for (const [pixel, label] of frame.owner.entries()) {
        if (label !== 1) continue
        samples++
        if ((motion[2 * pixel]! | motion[2 * pixel + 1]!) & 0x7fff) moving++
      }
      return { samples, moving }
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
          'zero-normal': await sample('flat', 0),
          'skinned-hull': await sample('subject', 1, 0, true),
          'skinned-wall': await sample('hidden', 1, 0, true),
        },
        motion: preset === 'modern' ? await stationaryMotion() : undefined,
      }
    } finally {
      graph.controls.close()
    }
  })
