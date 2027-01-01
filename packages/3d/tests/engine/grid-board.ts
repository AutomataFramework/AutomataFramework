import { DataUtils } from 'three/webgpu'
import { withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
import { projection } from '../../src/cameras/camera.ts'
import { createLook, vintage, modern } from '../../src/look.ts'
import { definitionOf } from '../../src/look-definition/definition.ts'
import { graphView } from '../../src/stage/frame/view.ts'
import { selectLook3D } from '../../src/stage/pipeline-select/select.ts'
import { stockPalette } from '../../src/look/palette.ts'
import { manifest } from '../lib/blockout/game.ts'
import { calibrationBox } from '../fixtures/calibration/box.ts'
import type { LookSettings } from '../../src/appearance/types.ts'

const width = 640,
  height = 360
const grid = { vertexSnap: 120, affineWarp: 0.75 }
const pattern = (red: number, green: number) => ({
  width: 2,
  height: 2,
  bytes: Uint8Array.from([red, green, 32, 255, 38, 48, 96, 255, 38, 48, 96, 255, red, green, 32, 255]),
})

function picture(bytes: Uint8Array) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  canvas.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(bytes), width, height), 0, 0)
  const levels = new Set(new Uint32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4))
  return { png: canvas.toDataURL().split(',')[1]!, colours: levels.size }
}

type Readback = Awaited<ReturnType<ReturnType<typeof graphView>['read']>>
function coverage(opaque: Readback, clear: Readback, faded: Readback, blended: Readback) {
  let visible = 0,
    samples = 0,
    errors = 0,
    blendedSamples = 0
  for (let y = 140; y < 220; y++)
    for (let x = 280; x < 360; x++) {
      const index = y * width + x
      const covered = (x + y) % 2 === 1
      const expected = covered ? opaque : clear
      const offset = index * 4
      const same = (a: Readback, b: Readback) =>
        a.colour.slice(offset, offset + 3).every((value, i) => value === b.colour[offset + i])
      if (opaque.owner[index] !== 1 || clear.owner[index] === 1 || opaque.depth[index] === clear.depth[index]) continue
      samples++
      if (faded.owner[index] === 1) visible++
      if (!same(blended, opaque) && !same(blended, clear)) blendedSamples++
      if (
        faded.owner[index] !== expected.owner[index] ||
        faded.depth[index] !== expected.depth[index] ||
        !same(faded, expected)
      )
        errors++
    }
  return { visible, samples, errors, blendedSamples }
}

export const gridBoard = (api: Api) =>
  withOwner(api, async (owner) => {
    let opacity = 1
    const built = {
      meshes: [
        calibrationBox({ x: 0, y: 2.3, z: 0 }, 2.1, 'brick', 1),
        calibrationBox({ x: -2.1, y: 1, z: -0.9 }, 1.7, 'stone', 2),
        calibrationBox({ x: 3.1, y: 1.2, z: -1 }, 2, 'wood', 3),
        calibrationBox({ x: 0, y: -5, z: 1.5 }, 10, 'slate', 4),
      ],
      opacity: (id: number) => (id === 1 ? opacity : 1),
    }
    const source = { brick: pattern(248, 180), stone: pattern(110, 200), slate: pattern(240, 216) }
    const palette = { brick: pattern(32, 255) }
    const options = {
      textures: source,
      palette,
      materials: Object.fromEntries(Object.entries(source).map(([name, texture]) => [name, { texture }])),
      time: () => 0,
    }
    const graph = graphView(owner, [], () => 0, [(await stockPalette(manifest))!])
    const studio = createLook(modern, options),
      retro = createLook(vintage, options)
    const state = await definitionOf(studio)!.load(owner, graph.controls, built)
    await definitionOf(retro)!.load(owner, graph.controls, built)
    const looks = [studio, retro]
    const states = new Map(looks.map((look) => [look, state]))
    const selection = selectLook3D(looks, states, 'modern', undefined, owner.gpu)
    graph.sync(selection, 'medium')
    const results = []
    owner.renderer.frameAutoUpdate = false
    const draw = (x = 0) => {
      owner.renderer.updateFrame()
      const shot = { position3D: { x, y: 2.3, z: 6 }, target3D: { x, y: 2.3, z: 0 } }
      const matrix = projection(shot, [width, height], { left: 0, top: 0, right: width, bottom: height })
      const solid = { background: [0, 0, 0, 1], draws: [], program: { pass: 'mesh' as const } }
      graph.draw({ solid, projection: matrix, faded: [] }, shot, { postSolid() {}, beforePresent() {} })
      return matrix
    }
    async function capture(name: string) {
      const bytes = await graph.readScreen()
      return { name, ...picture(bytes), rows: owner.targets.height }
    }
    try {
      graph.controls.resize(width, height)
      for (const lighting of ['physical', 'retro', 'painted'] as const) {
        const preset = lighting === 'physical' ? modern : vintage
        for (const [suffix, controls] of [
          ['off', {}],
          ['snap', { vertexSnap: 120 }],
          ['on', grid],
          ['reset', {}],
        ] as const) {
          selection.setLook3D(preset.id)
          selection.setLook3D({ lighting, ...controls })
          draw()
          // oxlint-disable-next-line no-await-in-loop -- read each look before replacing the graph.
          results.push(await capture(lighting + '-' + suffix))
        }
      }
      selection.setLook3D('modern')
      const medium = { ...modern.passes.low, post: 'screen' as const, bloom: 0, resolutionScale: 1 as const }
      const passes = { ...modern.passes, medium }
      const fade = async (weight: number, ditherFades: boolean) => {
        opacity = weight
        selection.setLook3D({ passes, ditherFades })
        draw()
        const read = await graph.read()
        return { ...read, colour: await owner.read(owner.targets.get('colour')) }
      }
      const opaque = await fade(1, true)
      const clear = await fade(0, true)
      const blended = await fade(0.5, false)
      results.push(await capture('fade-off'))
      const faded = await fade(0.5, true)
      results.push(await capture('fade-on'))
      opacity = 1
      const pixel = { id: 'pixel', name: 'pixel', on: true, settings: { fit: 'nearest' } }
      const snap = { id: 'palette', name: 'paletteSnap', on: true, settings: { palette: 'automata56' } }
      for (const [name, textures, filters, paletteTable] of [
        ['grid-off', 'source', [pixel], 0],
        ['grid-textures', 'palette', [pixel], 0],
        ['grid-exact', 'palette', [pixel, snap], 0],
        ['grid-table', 'palette', [pixel, snap], 64],
      ] as const) {
        selection.setLook3D({
          gridLines: 240,
          textures,
          filters,
          passes: { ...passes, medium: { ...medium, paletteTable } },
        })
        draw()
        // oxlint-disable-next-line no-await-in-loop -- each lookup runs on the same targets.
        results.push(await capture(name))
      }
      const table = selection.passes().paletteTable
      // Exercise the temporal shader directly on WebGL2 too. Its normal quality fit selects fast AA.
      const temporal = selectLook3D(looks, states, 'modern')
      graph.sync(temporal, 'medium')
      const film: LookSettings['passes']['medium'] = {
        ...modern.passes.medium,
        refraction: false,
        ambientOcclusion: 'off',
        contactShadows: 0,
        bloom: 0,
        exposure: 'areas',
        clusteredLights: false,
        resolutionScale: 1,
      }
      temporal.setLook3D({ ...grid, jitter: false, passes: { ...passes, medium: film } })
      const matrix = draw()
      const first = await graph.read()
      // A fractional pan moves the face one full grid cell. Unsnapped motion would be shorter.
      const columns = Math.round((width * grid.vertexSnap) / height)
      draw((0.9 * 2 * (6 - 2.1 / 2)) / (columns * matrix[0]!))
      const second = await graph.read()
      const bytes = await owner.read(owner.targets.get('velocity'))
      const motion = new Uint16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 2)
      const edge = (frame: Readback) => frame.owner.indexOf(1, width * 180)
      const shift = edge(second) - edge(first)
      let errors = 0
      for (let x = 280; x < 360; x++) {
        const offset = 2 * (180 * width + x)
        const distance = DataUtils.fromHalfFloat(motion[offset]!) * width
        if (Math.abs(distance - shift) > 0.01 || motion[offset + 1]! & 0x7fff) errors++
      }
      results.push(await capture('temporal-pan'))
      const half = async (target: string) => {
        const pixels = await owner.read(owner.targets.get(target))
        return new Uint16Array(pixels.buffer, pixels.byteOffset, pixels.byteLength / 2)
      }
      const [current, resolved] = await Promise.all([half('colour'), half('resolved')])
      let trail = 0,
        exposed = 0
      for (let i = 0; i < first.owner.length; i++) {
        if (first.owner[i] !== 1 || second.owner[i] === 1) continue
        for (let channel = 0; channel < 3; channel++) {
          const at = i * 4 + channel
          trail = Math.max(
            trail,
            Math.abs(DataUtils.fromHalfFloat(current[at]!) - DataUtils.fromHalfFloat(resolved[at]!)),
          )
        }
        exposed++
      }
      return {
        trail,
        exposed,
        api: owner.gpu.api,
        results,
        coverage: coverage(opaque, clear, faded, blended),
        table,
        shift,
        errors,
      }
    } finally {
      graph.controls.close()
    }
  })
