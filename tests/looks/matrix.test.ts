import { expect, test } from 'bun:test'
import { targetSet, type RenderOwner } from '@automataframework/core/render'
import { globalValues } from '../../packages/core/src/render/owner/globals.ts'
import { makeBuffer } from '../../packages/core/src/render/pictures/buffers.ts'
import { makeTexture } from '../../packages/core/src/render/pictures/textures.ts'
import { adaptLook3D } from '../../packages/3d/src/look/adapter.ts'
import { createLook, modern } from '../../packages/3d/src/look.ts'
import { lookFeatures } from '../../packages/3d/src/look-engine/features/features.ts'
import { lookNodes } from '../../packages/3d/src/look-engine/graph/graph.ts'
import * as retro from '../../packages/3d/src/look-engine/retro/nodes.ts'
import * as physical from '../../packages/3d/src/look-engine/physical/nodes.ts'
import { createRenderGraph3D } from '../../packages/3d/src/render-graph/execution/graph.ts'

const switches = {
  lightShafts: ['off', 'screen'],
  motionBlur: ['off', 'photo', 'always'],
  globalLight: ['baked', 'probes', 'screen'],
  gpuCulling: [false, true],
  detailLevels: [false, true],
  lightCookies: [false, true],
  areaLights: [0, 2],
  gpuParticles: [0, 4096],
  grassBlades: [0, 2000],
  lightmapFilter: ['bilinear', 'bicubic'],
  specularAntiAliasing: [false, true],
  materialPasses: [0, 3],
  materialLobes: [false, true],
  sky: ['gradient', 'scattering'],
  fogModel: ['distance', 'height'],
  fogVolumes: [0, 3],
  volumetricFog: ['off', 'froxel'],
  clouds: ['off', 'layer', 'volume'],
  sunShadow: ['off', 'map', 'cascades'],
  staticSunShadow: [false, true],
  softShadows: [false, true],
  capsuleShadows: [0, 16],
  localShadows: [0, 2],
  contactShadows: [0, 4],
  refraction: [false, true],
  reflections: ['off', 'probes', 'screen', 'planar'],
  gridLines: [0, 240],
  vertexSnap: [undefined, 120],
  affineWarp: [undefined, 0.5],
  paletteTable: [false, true],
  ditherFades: [false, true],
  post: ['screen', 'film'],
  antiAliasing: ['off', 'fast', 'temporal', 'edges'],
  ambientOcclusion: ['off', 'half'],
  edges: [false, true],
  bloom: [0, 2],
} as const

const target = (colours: readonly ReturnType<typeof makeTexture>[], depth?: ReturnType<typeof makeTexture>) => ({
  textures: colours.map((colour) => colour.texture),
  depthTexture: depth?.texture,
})

function adapter(api: 'webgpu' | 'webgl2') {
  const compute = api === 'webgpu'
  const held = new Set<{ name: string }>()
  const texture: RenderOwner['texture'] = (name, description) => {
    const picture = makeTexture(name, description, (value) => held.delete(value))
    held.add(picture)
    return picture
  }
  const buffer: RenderOwner['buffer'] = (name, use, data, size = 1) => {
    const made = makeBuffer(name, use, data, size, (value) => held.delete(value))
    held.add(made)
    return made
  }
  const targets = targetSet(texture, () => 0)
  targets.resize(64, 64)
  const gpu: RenderOwner['gpu'] = {
    api,
    name: api,
    limits: { maxTextureSize: 8192, maxColourTargets: compute ? 8 : 4, storageBuffers: compute ? 8 : 0 },
    features: new Set(
      compute
        ? ['float32-filterable', 'indirect-first-instance', 'rg11b10ufloat-renderable']
        : ['EXT_color_buffer_float'],
    ),
  }
  const owner = {
    gpu,
    buffer,
    texture,
    target,
    targets,
    renderer: { domElement: { width: 64, height: 64 } },
    programs: {},
    globalUniforms: globalValues(),
  } as unknown as RenderOwner
  return { owner, held }
}

for (const api of ['webgpu', 'webgl2'] as const)
  for (const lighting of ['retro', 'physical', 'painted'] as const)
    for (const [key, values] of Object.entries(switches))
      for (const value of values)
        test('engine graph ' + [api, lighting, key, String(value)].join('/'), () => {
          const { owner, held } = adapter(api)
          const appearance = { ...modern, lighting }
          const tier = key === 'globalLight' || key === 'motionBlur' ? 'ultra' : 'high'
          const requested = { ...modern.passes[tier], skyCubeSize: 64 as const }
          if (key === 'paletteTable') {
            requested.paletteTable = value ? 64 : 0
            appearance.textures = value ? 'palette' : 'source'
          } else if (Object.hasOwn(requested, key)) Object.assign(requested, { [key]: value })
          else if (value === undefined) Reflect.deleteProperty(appearance, key)
          else Object.assign(appearance, { [key]: value })
          const combined = key === 'grassBlades' || key === 'globalLight'
          if (combined) {
            if (key === 'globalLight') requested.grassBlades = 2000
            requested.gpuCulling = true
            requested.gpuParticles = 4096
          }
          const { passes } = createLook(appearance).fit(owner.gpu, requested)
          if (combined) expect(passes.grassBlades).toBe(requested.grassBlades)
          if (key === 'gpuParticles' || combined)
            expect(passes.gpuParticles).toBe(api === 'webgpu' ? requested.gpuParticles : 0)
          const features = lookFeatures(appearance, passes, owner.gpu)
          expect(features.shading).toBe(lighting)
          const frame = adaptLook3D(appearance, tier, false)
          frame.passes = passes
          try {
            const nodes = lookNodes(owner, features, {
              stages: lighting === 'physical' ? physical : retro,
              appearance,
              passes,
              scene: null,
              retro: { ...retro.retroDefaults, atmosphere: frame.air },
              physical: { splatLod: retro.retroDefaults.splatLod },
              assets: undefined,
              orthographic: false,
              secondary: false,
              current: () => frame,
            })
            const graph = createRenderGraph3D(owner, nodes)
            try {
              expect(graph.names).toHaveLength(nodes.length)
              if (key === 'lightShafts') {
                const shafts = nodes.filter((node) => node.name === 'light-shafts')
                expect(shafts).toHaveLength(value === 'screen' ? 1 : 0)
                expect(nodes.some((node) => node.writes.includes('shafts'))).toBe(value === 'screen')
                if (shafts.length) {
                  expect(shafts[0]!.reads).toContain(lighting === 'physical' ? 'shadows' : 'shadow')
                  expect(owner.targets.get('shafts').description).toMatchObject({ width: 32, height: 32 })
                }
              }
              if (key === 'motionBlur') {
                const active = passes.motionBlur !== 'off'
                const motion = nodes.find((node) => node.name === 'motion-blur')
                expect(!!motion).toBe(active)
                if (motion) {
                  expect(motion.reads).toContain('velocity')
                  expect(nodes.filter((node) => node.writes.includes('velocity'))).toHaveLength(1)
                  if (passes.antiAliasing === 'temporal') expect(motion.reads).toContain('resolved')
                }
              }
              if (key === 'globalLight') {
                const fallback = requested.globalLight === 'screen' && api === 'webgl2'
                expect(passes.globalLight).toBe(fallback ? 'probes' : requested.globalLight)
                const screen = value === 'screen' && api === 'webgpu'
                expect(graph.names.includes('global-light')).toBe(screen)
                expect(nodes.some((node) => node.writes.includes('albedo'))).toBe(screen)
              }
              if (key === 'gpuCulling' || combined)
                expect(graph.names.includes('visibility')).toBe(requested.gpuCulling && api === 'webgpu')
              if (key === 'fogVolumes') expect(graph.names.includes('fog-volumes')).toBe(value !== 0)
              if (key === 'reflections') {
                expect(passes.reflections).toBe(requested.reflections)
                expect(graph.names.includes('screen-reflections')).toBe(value === 'screen')
                if (value === 'planar') expect(graph.names).not.toContain('reflection-blend')
              }
              const written = new Set<string>()
              for (const name of graph.names) {
                const node = nodes.find((entry) => entry.name === name)!
                for (const input of node.reads) expect(written.has(input), name + ' reads ' + input).toBe(true)
                for (const output of node.writes) written.add(output)
              }
              expect(written.has('screen')).toBe(true)
            } finally {
              graph.destroy()
            }
          } finally {
            owner.targets.destroy()
          }
          expect([...held].map((texture) => texture.name)).toEqual([])
        })
