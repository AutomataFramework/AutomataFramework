import { float, screenUV, vec3, vec4 } from 'three/tsl'
import { projection } from '../../src/cameras/camera.ts'
import { adaptLook3D } from '../../src/look/adapter.ts'
import { lookFeatures } from '../../src/look-engine/features/features.ts'
import { lookNodes } from '../../src/look-engine/graph/graph.ts'
import * as stages from '../../src/look-engine/retro/nodes.ts'
import { createRenderGraph3D } from '../../src/render-graph/execution/graph.ts'
import { frame } from '../features/render-graph/frame.ts'
import { fogSample } from '../../src/shaders/fog/sample.ts'
import { drawScreen, withOwner, type Api } from '../../../core/tests/lib/shader-fixture.ts'
import { vintage, modern } from '../../src/look.ts'
import { atmospherePresets, type PassSettings } from '../../src/look/appearance-settings.ts'
import { courtyard, picture, width, height } from './courtyard.ts'

const modes = {
  gradient: {},
  scattering: { sky: 'scattering' },
  height: { fogModel: 'height' },
  froxel: { fogModel: 'height', volumetricFog: 'froxel' },
  layer: { clouds: 'layer' },
  volume: { clouds: 'volume' },
  combined: { sky: 'scattering', fogModel: 'height', volumetricFog: 'froxel', clouds: 'volume' },
  distance: { fogModel: 'distance' },
} as const satisfies Record<string, Partial<PassSettings>>

function sample(bytes: Uint8Array, top: number, bottom: number) {
  let sum = 0
  const colours = new Set<number>()
  for (let y = top; y < bottom; y++)
    for (let x = 220; x < 420; x++) {
      const offset = 4 * (width * y + x)
      const red = bytes[offset]!,
        green = bytes[offset + 1]!,
        blue = bytes[offset + 2]!
      sum += red + green + blue
      colours.add(red * 65536 + green * 256 + blue)
    }
  return { mean: sum / ((bottom - top) * 600), colours: colours.size }
}

function skyRamp(bytes: Uint8Array) {
  let step = 0,
    flat = 0,
    run = 0
  for (let row = 1; row < 84; row++) {
    const offset = 4 * (row * width + width / 2)
    const change = Math.max(
      ...[0, 1, 2].map((channel) => Math.abs(bytes[offset + channel]! - bytes[offset + channel - 4 * width]!)),
    )
    step = Math.max(step, change)
    run = change === 0 ? run + 1 : 0
    flat = Math.max(flat, run)
  }
  return { step, flat }
}

export const board = (api: Api) =>
  withOwner(api, async (owner) => {
    const ramp = await drawScreen(
      owner,
      {
        name: 'distance and height ramps',
        inputs: [],
        features: [],
        parameters: [],
        build() {
          const film = { fogDensity: float(0.2), fogFalloff: float(0.5), fogColour: vec3(1) }
          const point = vec3(screenUV.x.mul(12), 1, 0)
          const eye = vec3(0, 1, 0)
          const distance = fogSample(undefined, true).apply(film, vec3(0), eye, point)
          const heightFog = fogSample().apply(film, vec3(0), eye, point)
          return { colour: vec4(distance.r, heightFog.r, 0, 1) }
        },
      },
      { width: 512, height: 1 },
    )
    const air = structuredClone(atmospherePresets['vintage-day']!)
    Object.assign(air.fog, {
      colour: [0.14, 0.26, 0.48],
      density: 0.15,
      falloff: 1.6,
      height: 1.1,
      scatter: 0.75,
      reach: 40,
    })
    const { graph, selection, problems, readHalf, matrix, solid, shot, orphaned } = await courtyard(owner, {
      looks: new Map(),
      atmospheres: new Map([[air.id, air]]),
    })
    selection.frame('high', false)
    graph.sync(selection, 'high')
    const results = []
    try {
      graph.controls.resize(width, height)
      for (const lighting of ['retro', 'painted', 'physical'] as const) {
        const physical = lighting === 'physical'
        const preset = physical ? modern : vintage
        for (const post of ['screen', 'film'] as const) {
          // Separate equivalent WebGL2 fallbacks so both captures start with fresh temporal history.
          const steps = physical
            ? (['height', 'distance'] as const)
            : (['gradient', 'height', 'scattering', 'froxel', 'layer', 'combined', 'volume', 'gradient'] as const)
          for (const mode of steps) {
            const high = {
              ...preset.passes.medium,
              post,
              hdr: post === 'film',
              refraction: false,
              ...(post === 'film' && { antiAliasing: 'temporal' as const, contactShadows: 4 as const }),
              ...modes[mode],
            }
            selection.setLook3D({
              ...preset,
              lighting,
              atmosphere: air.id,
              gridLines: 0,
              passes: { ...preset.passes, high },
              toneMap: post === 'film' ? 'ACES' : 'none',
            })
            const nodes = new Set<string>()
            for (let index = 0; index < 2; index++) {
              graph.draw({ solid, projection: matrix, faded: [] }, shot, { postSolid() {}, beforePresent() {} })
              for (const row of graph.trace()) if (!row.skipped) nodes.add(row.node)
            }
            // oxlint-disable-next-line no-await-in-loop -- Capture each graph before replacing it.
            const bytes = await graph.readScreen()
            if (owner.targets.get('colour').description.format === 'rgba16float') {
              // oxlint-disable-next-line no-await-in-loop -- Check before the display conversion clamps invalid values.
              const half = await readHalf('colour')
              if (half.some((word) => (word & 0x7c00) === 0x7c00)) throw Error('Non-finite HDR sample in ' + mode)
            }
            if (api === 'webgl2') {
              const context = owner.renderer.getContext() as unknown as WebGL2RenderingContext
              if (context.isContextLost() || context.getError() !== context.NO_ERROR)
                problems.push('WebGL error in ' + mode)
            }
            results.push({
              lighting,
              post,
              mode,
              ...picture(bytes),
              ramp: skyRamp(bytes),
              sky: sample(bytes, 0, 85),
              // Two gaps shared by the layer and volume in this fixed courtyard view.
              gaps: [38 * width + 240, 40 * width + 230].flatMap((pixel) =>
                Array.from(bytes.subarray(pixel * 4, pixel * 4 + 3)),
              ),
              floor: sample(bytes, 260, 350),
              nodes: [...nodes],
              settledSteps: graph.trace().find((row) => row.node === 'atmosphere')?.passes,
              orphaned: orphaned(),
              lowered: selection.lowered(),
            })
          }
        }
      }
    } finally {
      graph.controls.close()
    }
    return { api: owner.gpu.api, problems, results, ramp: Array.from(ramp) }
  })

export const nightFog = (api: Api) =>
  withOwner(api, async (owner) => {
    const view = frame(64, 64)
    const camera = { ...view.camera, projection: { type: 'perspective' as const, fieldOfView: 70 } }
    view.draws.projection.set(projection(camera, [64, 64], { left: 0, top: 0, right: 64, bottom: 64 }))
    owner.renderer.setSize(64, 64, false)
    const results = []
    for (const lighting of ['retro', 'painted'] as const) {
      for (const hdr of [false, true]) {
        owner.targets.destroy()
        owner.targets.resize(64, 64)
        const appearance = { ...vintage, lighting, edges: false, toneMap: 'none' as const }
        const look = adaptLook3D(appearance, 'medium', false)
        const passes: PassSettings = {
          ...look.passes,
          post: 'film',
          hdr,
          exposure: 'off',
          antiAliasing: 'off',
          bloom: 0,
          fogModel: 'height',
          volumetricFog: 'froxel',
        }
        look.passes = passes
        const atmosphere = {
          ...look.air,
          ambientStrength: 0.5,
          daylight: [0, 0, 0] as const,
          fog: { ...look.air.fog, colour: [0.6, 0, 0] as const, density: 2, falloff: 0, scatter: 1 },
        }
        look.air = atmosphere
        const nodes = lookNodes(owner, lookFeatures(appearance, passes), {
          stages,
          appearance,
          passes,
          scene: null,
          retro: { ...stages.retroDefaults, atmosphere },
          physical: { splatLod: stages.retroDefaults.splatLod },
          assets: undefined,
          orthographic: false,
          secondary: false,
          current: () => look,
        })
        const graph = createRenderGraph3D(owner, nodes)
        async function sky(photo = false) {
          graph.run({ ...view, camera, photo })
          const bytes = await owner.read(owner.targets.get('screen'))
          const offset = (10 * 64 + 32) * 4
          return Array.from(bytes.slice(offset, offset + 3))
        }
        try {
          // oxlint-disable-next-line no-await-in-loop -- Change only the ambient light between frames.
          const lit = await sky()
          atmosphere.ambientStrength = 0
          // oxlint-disable-next-line no-await-in-loop -- Read the history before a photo resets it.
          const blended = await sky()
          // oxlint-disable-next-line no-await-in-loop -- The photo samples the dark volume without history.
          const dark = await sky(true)
          results.push({ lighting, hdr, lit, blended, dark })
        } finally {
          graph.destroy()
        }
      }
    }
    return results
  })
