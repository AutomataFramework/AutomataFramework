import { Fn, float, vec3, vec4 } from 'three/tsl'
import type { InputValue, RenderOwner } from '@automataframework/core/render'
import { probeLight, probeVolume } from '../../src/global-light/probes/volume.ts'
import { drawScreen, withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
import { slab3D } from '../vintage/hall.ts'
import { projection } from '../../src/cameras/camera.ts'
import { createLook, modern, vintage } from '../../src/look.ts'
import { definitionOf } from '../../src/look-definition/definition.ts'
import { graphView } from '../../src/stage/frame/view.ts'
import { selectLook3D } from '../../src/stage/pipeline-select/select.ts'
import { room } from './painted-board.ts'
import { picture, width, height } from './courtyard.ts'
import { channels } from '../../src/materials/colour.ts'

function rooms() {
  const { built } = room('calibration', false)
  const red = '#ff1008'
  Object.assign(built.surfaces.materials.glow!, { colour: red, linearColour: channels(red), emissiveStrength: 4 })
  built.meshes = [
    slab3D(-6, -3, -0.2, 6, 6, 0.2, 'stone', 1),
    slab3D(0, -3, -0.2, 6, 6, 0.2, 'stone', 2),
    slab3D(-0.12, -3, 0, 0.24, 6, 2, 'slate', 3),
    slab3D(-6, -2, 0, 12, 0.15, 3, 'glow', 4),
  ]
  built.meshes[1]!.sky.fill(4)
  const coefficients = new Float32Array(54)
  coefficients.set([18, 8, 2])
  const lightField = {
    hash: new Uint8Array(32),
    sunKeys: ['day'],
    positions3D: [
      { x: -1, y: 0, z: 1 },
      { x: 1, y: 0, z: 1 },
    ],
    coefficients,
    sky: new Uint8Array(144),
    bentNormals: new Int8Array(288),
  }
  return { built, lightField }
}

async function wallSamples(owner: RenderOwner, field: ReturnType<typeof rooms>['lightField']) {
  const volume = probeVolume(
    owner,
    { ...modern.passes.high, globalLight: 'probes', lightFieldCoefficients: 4 },
    {
      ...field,
      positions3D: [{ x: 0, y: 0, z: 1 }],
      coefficients: field.coefficients.slice(0, 27),
    },
  )!
  const features: string[] = []
  const inputs: Record<string, InputValue> = {}
  volume.bind(features, inputs)
  volume.update()
  try {
    const bytes = await drawScreen(
      owner,
      {
        name: 'wall visibility',
        features,
        parameters: [],
        inputs: [{ name: 'indirect', type: 'texture' }],
        build(context) {
          const sample = (z: number, normal: number, sky: number) =>
            probeLight(context, vec3(0, 0, z), vec3(0, 0, normal), float(sky)).r.mul(0.5)
          return {
            colour: Fn(() => {
              return vec4(sample(0, 1, 1), sample(0, -1, 1), sample(0, 1, 0), sample(1, 1, 1))
            })(),
          }
        },
      },
      { width: 1, height: 1 },
      { choice: { features }, inputs },
    )
    return Array.from(bytes)
  } finally {
    volume.destroy()
  }
}

function patch(bytes: Uint8Array, x: number, size: number) {
  const sum = [0, 0, 0]
  for (let y = 130; y < 230; y++)
    for (let i = x; i < x + size; i++) {
      const start = (y * width + i) * 4
      for (let channel = 0; channel < 3; channel++) sum[channel]! += bytes[start + channel]!
    }
  return sum.map((value) => value / (100 * size))
}

export const board = (api: Api) =>
  withOwner(api, async (owner) => {
    const { built, lightField } = rooms()
    const samples = await wallSamples(owner, lightField)
    const graph = graphView(owner, [], () => 0)
    const options = {
      lightField,
      time: () => 0,
      sun: { direction3D: { x: 0, y: 1, z: 0 }, strength: 0, lux: 0, colour: [1, 1, 1] as const },
    }
    const grid = createLook(vintage, options),
      studio = createLook(modern, options)
    const state = await definitionOf(grid)!.load(owner, graph.controls, built)
    await definitionOf(studio)!.load(owner, graph.controls, built)
    const selection = selectLook3D(
      [grid, studio],
      new Map([
        [grid, state],
        [studio, state],
      ]),
      'vintage',
      undefined,
      owner.gpu,
    )
    const problems: string[] = []
    const device = Reflect.get(owner.renderer.backend, 'device') as GPUDevice | undefined
    device?.addEventListener('uncapturederror', (e) => problems.push(e.error.message))
    selection.frame('ultra', false)
    graph.sync(selection, 'ultra')
    const solid = { background: [0, 0, 0, 1], draws: [], program: { pass: 'mesh' as const } }
    const frames = []
    try {
      graph.controls.resize(width, height)
      for (const lighting of ['physical', 'retro', 'painted'] as const) {
        const preset = lighting === 'physical' ? modern : vintage
        for (const lens of ['perspective', 'orthographic'] as const) {
          const shot = {
            position3D: { x: 0, y: 1.8, z: 6 },
            target3D: { x: 0, y: 0, z: 0 },
            projection: lens === 'perspective' ? { type: lens, fieldOfView: 45 } : { type: lens, height: 5 },
          }
          const matrix = projection(shot, [width, height], { left: 0, top: 0, right: width, bottom: height })
          for (const mode of ['default', 'baked', 'probes', 'screen'] as const) {
            const ultra = {
              ...vintage.passes.ultra,
              sunShadow: 'off' as const,
              contactShadows: 0 as const,
              ambientOcclusion: 'off' as const,
              refraction: false,
              bloom: 0,
              antiAliasing: 'off' as const,
              resolutionScale: 1,
              ...(mode !== 'default' && { globalLight: mode }),
            }
            selection.setLook3D({
              ...preset,
              lighting,
              gridLines: 0,
              edges: false,
              passes: { ...preset.passes, ultra },
            })
            graph.draw({ solid, projection: matrix, faded: [] }, shot, { postSolid() {}, beforePresent() {} })
            // oxlint-disable-next-line no-await-in-loop -- read each view before replacing its graph.
            const bytes = await graph.readScreen()
            const trace = graph.trace().map(({ node, draws, passes }) => ({ node, draws, passes }))
            frames.push({
              lighting,
              mode,
              lens,
              trace,
              // oxlint-disable-next-line no-await-in-loop -- record the captured display bytes in frame order.
              presented: new Uint8Array(await crypto.subtle.digest('SHA-256', bytes.slice())).toHex(),
              png: picture(bytes).png,
              lit: patch(bytes, 210, 70),
              dark: patch(bytes, 360, 70),
              edge: patch(bytes, 410, 64),
            })
          }
        }
      }
    } finally {
      graph.controls.close()
    }
    return { api: owner.gpu.api, problems, samples, frames, bytes: owner.bytes() }
  })
