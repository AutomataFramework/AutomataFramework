import { expect, test } from 'bun:test'
import { targetSet, type RenderOwner } from '../../core/src/render.ts'
import { makeTexture } from '../../core/src/render/pictures/textures.ts'
import { makeBuffer } from '../../core/src/render/pictures/buffers.ts'
import { bindReflections } from '../src/environment/filter.ts'
import { surfaceCache } from '../src/render-graph/surfaces/cache.ts'
import { scene } from '../src/shaders/forward/family.ts'
import { passes } from '../src/appearance/passes.ts'
import { createLook, modern, vintage, vintageHighPixel, vintageLowPixel } from '../src/look.ts'
import { adaptLook3D } from '../src/look/adapter.ts'
import { definitionOf, type ViewControls } from '../src/look-definition/definition.ts'
import { passNotes3D } from '../src/look/notes.ts'
import { createRenderGraph3D } from '../src/render-graph/execution/graph.ts'
import { frame } from './features/render-graph/frame.ts'
import { missingInputs, orderedNodes } from '../src/render-graph/order/order.ts'
import { depthLevels, depthPyramid } from '../src/reflections/pyramid/depth.ts'

const modes = ['off', 'probes', 'screen', 'planar'] as const
test('all presets leave reflections off and each tier accepts one bounded choice', () => {
  for (const [tier, limit] of [
    ['low', 1],
    ['medium', 2],
    ['high', 4],
    ['ultra', 4],
  ] as const) {
    for (const look of [modern, vintage, vintageLowPixel, vintageHighPixel])
      expect(look.passes[tier].reflections).toBe('off')
    const field = passes.unwrap().shape[tier].unwrap().shape.reflections
    expect(field.parse(undefined)).toBe('off')
    expect(modes.filter((mode) => field.safeParse(mode).success)).toEqual(modes.slice(0, limit))
    expect(field.safeParse(['screen', 'planar']).success).toBe(false)
  }
})

const buffer: RenderOwner['buffer'] = (name, use, data, size = 1) => makeBuffer(name, use, data, size, () => {})

function fixture(api: 'webgpu' | 'webgl2') {
  let textures = 0
  const texture: RenderOwner['texture'] = (name, description) => {
    const result = makeTexture(name, description, (released) => {
      textures -= released.bytes
    })
    textures += result.bytes
    return result
  }
  const targets = targetSet(texture, () => 0)
  targets.resize(641, 361)
  return {
    targets,
    texture,
    buffer,
    bytes: () => ({ textures }),
    gpu: { api, name: api, features: new Set(['EXT_color_buffer_float']), limits: { maxTextureSize: 8192 } },
    globalUniforms: { declare() {}, set() {} },
    renderer: { domElement: targets, info: { frame: 0 }, getRenderTarget: () => null, setRenderTarget() {} },
  } as unknown as RenderOwner
}

test('visibility skips with a compute trace when the graph has no compute support', () => {
  const source = fixture('webgpu')
  const [visibility] = depthPyramid(source)
  const owner = fixture('webgl2')
  owner.targets.add('depth', { format: 'depth24plus' })
  const graph = createRenderGraph3D(owner, [
    {
      name: 'geometry',
      reads: [],
      writes: ['depth'],
      when: () => false,
      build: (context) => ({ depth: context.read('depth') }),
    },
    visibility!,
  ])
  try {
    expect(visibility!.compute).toBe('optional')
    graph.run(frame(641, 361))
    expect(graph.trace()).toContainEqual(
      expect.objectContaining({ node: 'visibility', skipped: true, passes: 0, reason: 'Compute needs WebGPU.' }),
    )
  } finally {
    graph.destroy()
    owner.targets.destroy()
    source.targets.destroy()
  }
})

for (const api of ['webgpu', 'webgl2'] as const) {
  test(api + ' shares probe rows across draws and releases them with the scene cache', () => {
    const owner = fixture(api)
    const cache = surfaceCache(owner, false)
    const field = { reflectionProbes: new Float32Array(64) }
    function bind(mode: string, light?: typeof field) {
      const surface = { source: scene, features: [] as string[], inputs: {} }
      bindReflections(surface, undefined, mode, light, cache.records)
      return surface
    }
    expect(bind('off', field).features).toEqual([])
    expect(bind('probes').features).toEqual([])
    const before = owner.bytes().textures
    const probes = bind('probes', field)
    expect(probes.features).toEqual(['LOCAL_PROBES'])
    expect(bind('screen', field).inputs).toEqual(probes.inputs)
    expect(owner.bytes().textures - before).toBe(field.reflectionProbes.byteLength)
    cache.destroy()
    expect(owner.bytes().textures).toBe(0)
  })

  test(api + ' releases every depth level on resize and close', () => {
    const owner = fixture(api)
    for (const width of [641, 320, 641]) {
      owner.targets.resize(width, 361)
      const nodes = depthPyramid(owner)
      expect(nodes.map((node) => node.name)).toEqual(api === 'webgpu' ? ['visibility'] : [...depthLevels])
      for (const [index, name] of depthLevels.entries())
        expect(owner.targets.get(name).description.width).toBe(Math.ceil(width / 2 ** (index + 1)))
      expect(owner.bytes().textures).toBeGreaterThan(0)
      for (const node of nodes) node.destroy?.()
      owner.targets.destroy()
      expect(owner.bytes().textures).toBe(0)
    }
  })

  for (const preset of [modern, vintage, { ...vintage, lighting: 'painted' as const }])
    test(api + ' ' + preset.lighting + ' never builds planar and screen reflections together', async () => {
      const owner = fixture(api)
      const look = createLook(preset)
      const state = await definitionOf(look)!.load(owner, {} as ViewControls, null)
      for (const reflections of modes) {
        const high = { ...preset.passes.high, reflections }
        const request = { ...preset, passes: { ...preset.passes, high } }
        const fitted = look.fit(owner.gpu, high).passes
        expect(fitted.reflections).toBe(reflections)
        state.configure?.(adaptLook3D(request, 'high', false))
        const nodes = look.nodes(owner, request, fitted)
        try {
          const names = new Set(orderedNodes(nodes).map((node) => node.name))
          expect([...missingInputs(nodes).values()]).toEqual([])
          expect(names.has('screen-reflections') && names.has('planar-reflections')).toBe(false)
          expect(names.has('screen-reflections')).toBe(reflections === 'screen')
          expect(names.has('visibility') || names.has('depth-half')).toBe(reflections === 'screen')
          if (reflections === 'probes') expect(passNotes3D(request, fitted).omitted.reflections).toBeUndefined()
          if (reflections === 'planar')
            expect(passNotes3D(request, fitted).omitted.reflections?.reason).toContain('environment')
        } finally {
          for (const node of nodes) node.destroy?.()
          owner.targets.destroy()
        }
      }
      state.releaseScene?.()
    })
}
