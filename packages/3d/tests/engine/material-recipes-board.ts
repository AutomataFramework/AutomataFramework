import { createSimulationHost } from '@automataframework/core'
import { registerFigure, compose } from '../../src/scene.ts'
import { drawFigure, draws } from '../../src/figure-draw/submit.ts'
import { liveFigures3D } from '../../src/figure-draw/prepare.ts'
import { recipes } from '../../src/look/stock.ts'
import { rig } from '../features/figure-live/parts.ts'
import { recipeFigure } from './recipe-figure.ts'
import { withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
import type { LookDefinition, LookState } from '../../src/look-definition/definition.ts'
import { createLook, modern, vintage } from '../../src/look.ts'
import { graphView } from '../../src/stage/frame/view.ts'
import { loadLooks } from '../../src/stage/look/load.ts'
import { selectLook3D } from '../../src/stage/pipeline-select/select.ts'
import { loadMaterials } from '../../src/material-draw/library.ts'
import { batchStore3D } from '../../src/geometry/batches.ts'
import { drawing3D } from '../../src/draw/draw.ts'
import { drawBox } from '../../src/draw/commands.ts'
import { projection } from '../../src/cameras/camera.ts'
import { manifest } from '../lib/blockout/game.ts'
import { fixtureRenderer } from '../lib/renderer.ts'

const read = async (path: string) => new Blob([JSON.stringify(recipes.find((file) => file.id + '.json' === path))])
const content = recipes.map(({ id, kind }) => ({ id, kind, path: id + '.json' }))
const width = 320,
  height = 240
const shot = {
  position3D: { x: 0, y: 0, z: 4 },
  target3D: { x: 0, y: 0, z: 0 },
  projection: { type: 'orthographic' as const, height: 2.4 },
}

export const board = (api: Api, lighting: 'physical' | 'retro' | 'painted') =>
  withOwner(api, async (owner) => {
    using host = createSimulationHost()
    const graph = graphView(owner, [], () => 0)
    const looks = [createLook(modern), createLook(vintage)]
    const states = new Map<LookDefinition, LookState>()
    await loadLooks(states, looks, owner, graph.controls, undefined, null, read)
    const preset = lighting === 'physical' ? 'modern' : 'vintage'
    const selection = selectLook3D(looks, states, preset, undefined, owner.gpu)
    selection.frame('low', false)
    selection.setLook3D({ lighting, gridLines: 0 })
    const options = { manifest: { ...manifest, content }, read }
    const definitions = await loadMaterials(owner, options, [])
    const renderer = fixtureRenderer(host)
    const backend = batchStore3D()
    const drawing = drawing3D(renderer, backend)
    await drawing.load(options, definitions)
    const live = liveFigures3D(host, backend, draws(host))
    registerFigure(host, 'guard', recipeFigure(), rig)
    const matrix = projection(shot, [width, height], { left: 0, top: 0, right: width, bottom: height })
    async function sample(z: number, material: string, materialPasses = 1, flash = 1, rim = 1) {
      const passes = selection.look3D().passes
      selection.setLook3D({ passes: { ...passes, low: { ...passes.low, materialPasses } } })
      graph.sync(selection, 'low')
      graph.controls.resize(width, height)
      drawing.begin()
      drawing.drawing.shot = shot
      drawing.drawing.background = '#c7d9e4'
      drawBox(renderer, {
        position3D: shot.target3D,
        scale3D: { x: 2.4, y: 2.3, z: 0.1 },
        color: '#687a89',
        shading: 'unlit',
        owner: 21,
      })
      drawFigure(
        renderer,
        'guard',
        { matrices: [...compose({ x: 0, y: 0, z })] },
        {
          material,
          colour: '#4361a6',
          owner: 31,
          instanceUniforms: { 0: flash, 1: rim },
        },
      )
      const list = drawing.list(matrix, () => {})
      const pick = graph.draw(list, shot, { postSolid() {}, beforePresent() {} })
      const trace = graph.trace()
      const frame = await graph.read()
      const label = (x: number) =>
        frame.owner[Math.floor(frame.height / 2) * frame.width + Math.floor((x * frame.width) / width)]
      const labels = await crypto.subtle.digest('SHA-256', new Uint16Array(frame.owner))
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
        owners: Array.from(new Uint8Array(labels)).join(','),
        owner: label(160.5),
        ownerEdge: label(186.5),
        picked: (await pick.object(160.5 / width, 0.5))?.id,
        pickedEdge: (await pick.object(186.5 / width, 0.5))?.id,
        centre: pixel(160),
        edge: pixel(185),
        presented: Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new Uint8Array(bytes))), (byte) =>
          byte.toString(16).padStart(2, '0'),
        ).join(''),
      }
    }

    async function side(z: number) {
      return {
        off: await sample(z, 'outline-hull', 0),
        'outline-hull': await sample(z, 'outline-hull'),
        'outline-through-wall': await sample(z, 'outline-through-wall'),
        'hit-zero': await sample(z, 'hit-flash', 1, 0),
        'hit-flash': await sample(z, 'hit-flash', 1, 1, 0),
        'rim-zero': await sample(z, 'rim-highlight', 1, 1, 0),
        'rim-highlight': await sample(z, 'rim-highlight', 1, 0, 1),
        'x-ray': await sample(z, 'x-ray'),
      }
    }
    try {
      return {
        renderer: owner.gpu.api,
        lighting: selection.look3D().lighting,
        width,
        height,
        front: await side(1),
        behind: await side(-1),
      }
    } finally {
      live.close()
      graph.controls.close()
    }
  })
