import { Fn, float, vec3, vec4 } from 'three/tsl'
import type { InputValue, RenderOwner } from '@automataframework/core/render'
import { globalProbeLight } from '../../src/shaders/surface/probes.ts'
import { probeVolume } from '../../src/global-light/probes/volume.ts'
import { drawScreen, withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
import { slab3D } from '../vintage/hall.ts'
import { projection } from '../../src/cameras/camera.ts'
import type { Renderer } from '@automataframework/core'
import type { Surface } from '../../src/stage/stage.ts'
import { installViews } from '../../src/views/view.ts'
import { createRenderTexture, renderView } from '../../src/views/texture.ts'
import { createLook, lightmap, modern, vintage } from '../../src/look.ts'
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
            globalProbeLight(context, vec3(0, 0, z), vec3(0, 0, normal), float(sky)).r.mul(0.5)
          return {
            colour: Fn(() => {
              return vec4(sample(0, 0.1, 1), sample(0, -1, 1), sample(0, 1, 0), sample(1, 1, 1))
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

function patch(bytes: Uint8Array, x: number, size: number, top = 130, bottom = 230) {
  const sum = [0, 0, 0]
  for (let y = top; y < bottom; y++)
    for (let i = x; i < x + size; i++) {
      const start = (y * width + i) * 4
      for (let channel = 0; channel < 3; channel++) sum[channel]! += bytes[start + channel]!
    }
  return sum.map((value) => value / ((bottom - top) * size))
}

function floorSample(bytes: Uint8Array) {
  // Stay inside the lit half of the floor in both projections.
  const left = 10,
    size = 280,
    top = 310
  let clipped = 0
  for (let y = top; y < height; y++)
    for (let x = left; x < left + size; x++) if (bytes[(y * width + x) * 4] === 255) clipped++
  return { colour: patch(bytes, left, size, top, height), clipped: clipped / ((height - top) * size) }
}

async function capture(owner: RenderOwner, mapped: boolean) {
  const { built, lightField } = rooms()
  const source = lightField.coefficients.slice()
  const bakedMeshes = new Map<(typeof built.meshes)[number], ReturnType<typeof lightmap>>()
  if (mapped) {
    built.meshes[0]!.probePivot3D = 'vertices'
    bakedMeshes.set(built.meshes[1]!, lightmap(1, 1, new Uint8Array([255, 255, 255, 128])))
  }
  const graph = graphView(owner, [], () => 0)
  const options = {
    bakedMeshes,
    lightField,
    time: () => 0,
    sun: { direction3D: { x: 0, y: 1, z: 0 }, strength: 0, lux: 95000, colour: [1, 1, 1] as const },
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
  selection.frame('ultra', false)
  graph.sync(selection, 'ultra')
  const solid = { background: [0, 0, 0, 1], draws: [], program: { pass: 'mesh' as const } }
  const frames = []
  const temporal: string[][] = []
  try {
    graph.controls.resize(width, height)
    for (const lighting of ['physical', 'retro', 'painted'] as const) {
      const preset = lighting === 'physical' ? modern : vintage
      for (const lens of ['perspective', 'orthographic'] as const) {
        if (mapped && lens === 'orthographic') continue
        const shot = {
          position3D: { x: 0, y: 1.8, z: 6 },
          target3D: { x: 0, y: 0, z: 0 },
          projection: lens === 'perspective' ? { type: lens, fieldOfView: 45 } : { type: lens, height: 5 },
        }
        const matrix = projection(shot, [width, height], { left: 0, top: 0, right: width, bottom: height })
        for (const mode of ['default', 'empty', 'baked', 'probes', 'screen'] as const) {
          if (mapped && mode !== 'probes' && mode !== 'baked') continue
          if (mode === 'empty') lightField.coefficients.fill(0)
          else lightField.coefficients.set(source)
          const ultra = {
            ...vintage.passes.ultra,
            sunShadow: 'off' as const,
            contactShadows: 0 as const,
            ambientOcclusion: 'off' as const,
            refraction: false,
            bloom: 0,
            antiAliasing: 'off' as const,
            resolutionScale: 1,
            ...(mode !== 'default' && { globalLight: mode === 'empty' ? ('probes' as const) : mode }),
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
          let background: number[] = []
          if (!mapped && (mode === 'screen' || mode === 'baked')) {
            const high = { ...shot, target3D: { x: 0, y: 2, z: 0 } }
            const sky = projection(high, [width, height], { left: 0, top: 0, right: width, bottom: height })
            graph.draw({ solid, projection: sky, faded: [] }, high, { postSolid() {}, beforePresent() {} })
            // oxlint-disable-next-line no-await-in-loop -- compare the same strip above the walls.
            background = Array.from((await graph.readScreen()).slice(4 * 64, 4 * 128))
          }
          frames.push({
            background,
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
            floor: floorSample(bytes),
            lowerWall: patch(bytes, 60, 180, 255, 285),
            upperWall: patch(bytes, 60, 180, 0, 30),
          })
        }
      }
    }
    if (!mapped) {
      const ultra = { ...modern.passes.ultra, globalLight: 'screen' as const, views: 1 }
      selection.setLook3D({ ...modern, passes: { ...modern.passes, ultra } })
      const camera = {
        position3D: { x: 0, y: 1.8, z: 6 },
        target3D: { x: 0, y: 0, z: 0 },
        projection: { type: 'perspective' as const, fieldOfView: 45 },
        near: 0.1,
        far: 100,
      }
      const stage = {
        views: {
          owner,
          pipelines: selection,
          filters: [],
          now: () => 0,
          list: (matrix: Float32Array) => ({ solid, projection: matrix, faded: [] }),
        },
        begin() {},
        present() {},
        trace3D: () => [],
        release() {},
      } as unknown as Surface
      installViews(stage, {} as Renderer)
      const monitor = createRenderTexture(owner, 'monitor', { width: 160, height: 90, colour: 'rgba8unorm' })
      try {
        const matrix = projection(camera, [width, height], { left: 0, top: 0, right: width, bottom: height })
        for (let frame = 0; frame < 2; frame++) {
          stage.begin()
          renderView(owner, monitor, { camera, quality: 'ultra' })
          graph.draw({ solid, projection: matrix, faded: [] }, camera, { postSolid() {}, beforePresent() {} })
          stage.present()
          temporal.push([...graph.trace(), ...stage.trace3D()].map(({ node }) => node))
        }
        await owner.read(monitor.texture)
      } finally {
        monitor.destroy()
        stage.release()
      }
    }
  } finally {
    graph.controls.close()
  }
  return { frames, temporal }
}

export const board = (api: Api) =>
  withOwner(api, async (owner) => {
    const problems: string[] = []
    const device = Reflect.get(owner.renderer.backend, 'device') as GPUDevice | undefined
    device?.addEventListener('uncapturederror', (e) => problems.push(e.error.message))
    const screenSupported = !!device?.features.has('rg11b10ufloat-renderable')
    const samples = await wallSamples(owner, rooms().lightField)
    const { frames, temporal } = await capture(owner, false)
    const mapped = (await capture(owner, true)).frames.map(({ lighting, mode, lit, dark }) => ({
      lighting,
      mode,
      lit,
      dark,
    }))
    return { api: owner.gpu.api, screenSupported, problems, samples, frames, mapped, temporal, bytes: owner.bytes() }
  })
