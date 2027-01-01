import { vec2, vec3, vec4 } from 'three/tsl'
import type { Pair } from '../../src/shaders/shared/records.ts'
import { windSway } from '../../src/shaders/surface/wind/wind.ts'
import { evaluate, withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
import { createLook, vintage, modern } from '../../src/look.ts'
import { atmospherePresets } from '../../src/look/appearance-settings.ts'
import { definitionOf } from '../../src/look-definition/definition.ts'
import { graphView } from '../../src/stage/frame/view.ts'
import { selectLook3D } from '../../src/stage/pipeline-select/select.ts'
import { projection } from '../../src/cameras/camera.ts'
import { place3D } from '../../src/surfaces/surfaces.ts'
import { batchFloats } from '../../src/shaders/shared/layout.ts'
import { loadMeadow, meadows } from '../../src/foliage/grass/meadow.ts'

const width = 320,
  height = 180
const program = { pass: 'mesh' as const }
const origin = { x: 0, y: 0, z: 0 }
const shot = { position3D: { x: 1.7, y: 1.1, z: 3.2 }, target3D: { x: 0, y: 0.17, z: 0 } }
const points = [
  [-6, -6],
  [-6, 6],
  [6, 6],
  [6, -6],
]
const floor = {
  vertices: Float32Array.from(
    [0, 1, 2, 2, 3, 0].flatMap((index) => {
      const [x, z] = points[index]!
      return [x!, 0, z!, 0, 1, 0, 0, 0, 0.18, 0.13, 0.07]
    }),
  ),
}
function plant() {
  const vertices = []
  for (const sign of [1, -1])
    for (const [x, y] of [
      [0, 0],
      [0.13 * sign, 0.42],
      [0, 0.7],
      [0, 0],
      [0, 0.7],
      [-0.13 * sign, 0.42],
    ] as const)
      vertices.push(x, y, 0, 0, 0.6, sign * 0.8, 0, 0, 0.38 + y, 0.54, 0.07)
  return { vertices: new Float32Array(vertices) }
}
function patch(model: string, density: number, size: number) {
  const surface = { material: 'stone' }
  return {
    id: model,
    region: 'field',
    use: 'outside',
    floor: 0,
    ceiling: 4,
    walkable: true,
    surfaces: { floor: surface, walls: surface },
    components: { foliage3D: { model, density, seed: 3307, sway: 0.92 } },
    loop2D: [
      [-size, -size],
      [size, -size],
      [size, size],
      [-size, size],
    ],
  }
}

const difference = (a: Uint8Array, b: Uint8Array) => a.filter((value, index) => value !== b[index]).length

function picture(bytes: Uint8Array) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  canvas.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(bytes), width, height), 0, 0)
  return canvas.toDataURL().split(',')[1]!
}

export const sampleWind = (api: Api) =>
  withOwner(api, async (owner) => {
    const cases = [0, 0.26, 0.43, 0.7].flatMap((rise) =>
      [0, 9].flatMap((speed) =>
        [0, 1, 2, 3, 4, 5].flatMap((phase) => [0, 1, 2].map((seconds) => [rise, speed, phase, seconds] as const)),
      ),
    )
    const positions = await evaluate(owner, 'blade positions', cases, 6, (given, input) => {
      const { x: rise, y: speed, z: phase, w: time } = given(0)
      const wind = new Map<string, Pair>([
        ['windDirection', vec2(2, 2)],
        ['windSpeed', vec2(speed, speed)],
        ['windTime', vec2(time, 0)],
      ])
      const { world, priorPoint } = windSway(vec4(0, rise, 0, 1), {
        context: { choice: { features: ['WIND'], parameters: {} }, globals: (name) => wind.get(name)!, input },
        height: rise,
        plant: vec3(phase, 0.92, 0),
      })
      return [world.x, world.y, world.z, priorPoint.x, priorPoint.y, priorPoint.z]
    })
    return cases.map(([rise, speed, , seconds], index) => {
      const [x, y, z, ...prior] = positions[index]!
      return { height: rise, speed, seconds, x: x!, y: y!, z: z!, prior }
    })
  })

export const board = (api: Api) =>
  withOwner(api, async (owner) => {
    const graph = graphView(owner, [], () => 0)
    const looks = [createLook(modern), createLook(vintage)]
    const state = await definitionOf(looks[0]!)!.load(owner, graph.controls, null)
    await definitionOf(looks[1]!)!.load(owner, graph.controls, null)
    const atmospheres = new Map(
      [modern, vintage].map(({ atmosphere }) => {
        const air = { ...atmospherePresets[atmosphere]!, wind: { direction: 10, speed: 0 }, rain: 0 }
        return [atmosphere, air] as const
      }),
    )
    const files = { looks: new Map(), atmospheres }
    const selection = selectLook3D(looks, new Map(looks.map((look) => [look, state])), 'modern', files, owner.gpu)
    const plan = {
      format: 1,
      kind: 'sectors3D',
      id: 'field',
      uid: 'uid://6s1blkq5vq28s',
      seed: 1,
      start: 'grass',
      reach: [],
      openings: [],
      sectors: [patch('flower', 3, 1), patch('grass', 55, 3)],
    }
    const manifest = { content: [{ kind: plan.kind, id: plan.id, path: 'field.json' }], assets: [] }
    await loadMeadow(
      [state],
      manifest,
      async () => new Blob([JSON.stringify(plan)]),
      ({ asset }) => {
        if (asset !== 'flower') throw Error(asset)
        return [plant()]
      },
    )
    const meadow = meadows.get(state)!
    graph.sync(selection, 'low')
    owner.renderer.frameAutoUpdate = false
    const results: { name: string; png: string }[] = []
    const matrix = projection(shot, [width, height], { left: 0, top: 0, right: width, bottom: height })
    const batch = { geometry: floor, uniforms: new Float32Array(batchFloats) }
    place3D(batch, { position3D: origin }, matrix, { sunDirection3D: shot.position3D, ambient: 1 }, 1)
    const solid = { background: [0.3, 0.4, 0.5, 1], program, draws: [batch] }
    async function inspect(lighting: 'physical' | 'retro' | 'painted', capture = true) {
      const preset = lighting === 'physical' ? modern : vintage
      selection.setLook3D(preset.id)
      async function draw(name: string, grassBlades: number, seconds: number, reduced = false) {
        const low = { ...preset.passes.low, grassBlades, resolutionScale: 1, antiAliasing: 'off' as const, bloom: 0 }
        selection.setLook3D({
          lighting,
          ...(lighting === 'painted' && { painted: { base: [0.94, 1, 0.85] } }),
          atmosphere: preset.atmosphere,
          gridLines: 0,
          filters: [],
          passes: { ...preset.passes, low },
        })
        selection.frame('low', reduced)
        selection.clock.advance(seconds)
        owner.renderer.updateFrame()
        graph.draw({ solid, projection: matrix, faded: [] }, shot, { postSolid() {}, beforePresent() {} })
        const pixels = await graph.readScreen()
        if (name && capture) results.push({ name: 'foliage-' + lighting + '-' + name, png: picture(pixels) })
        return pixels
      }
      const air = atmospheres.get(preset.atmosphere)!
      air.wind.speed = 0
      meadows.delete(state)
      const empty = await draw('', 2000, 0)
      meadows.set(state, meadow)
      const off = await draw('off', 0, 0)
      const still = await draw('still', 2000, 0)
      air.wind.speed = 9
      const wind = await draw('wind', 2000, 1)
      const reduced = await draw('less-motion', 2000, 2, true)
      const later = await draw('', 2000, 3, true)
      return {
        lighting,
        empty: difference(empty, off),
        visible: difference(still, off),
        green: still.filter(
          (value, index) => index % 4 === 1 && value > still[index - 1]! + 10 && value > still[index + 1]! + 10,
        ).length,
        moving: difference(still, wind),
        frozen: difference(still, reduced) + difference(reduced, later),
      }
    }
    try {
      graph.controls.resize(width, height)
      const readings = [await inspect('physical'), await inspect('retro'), await inspect('painted')]
      graph.controls.close()
      const first = owner.bytes()
      await inspect('physical', false)
      graph.controls.close()
      return { results, readings, api: owner.gpu.api, first, last: owner.bytes() }
    } finally {
      graph.controls.close()
    }
  })
