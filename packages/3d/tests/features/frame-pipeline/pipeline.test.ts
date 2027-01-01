import { createLook, modern as modernPreset } from '../../../src/look.ts'
import { qualityPresets } from '../../../src/appearance/passes.ts'
import type { RenderOwner } from '@automataframework/core/render'
import { test, expect } from 'bun:test'
import { plainLook } from '../../../src/look-definition/definition.ts'
import { selectLook3D } from '../../../src/stage/pipeline-select/select.ts'
import { plainMeshes3D } from '../../../src/surfaces/plain.ts'
import { batchStore3D } from '../../../src/geometry/batches.ts'

test('only the last requested look is selected with the current quality', () => {
  const first = plainLook('first'),
    second = plainLook('second')
  const selection = selectLook3D([first, second], new Map(), 'first')
  selection.setLook3D('second')
  selection.setLook3D('first')
  expect(selection.selected()).toBe(first)
  selection.frame('high', false)
  selection.setLook3D('second')
  expect(() => selection.setLook3D('missing')).toThrow('missing')
  expect(selection.selected()).toBe(second)
  expect(selection.pixelRatio('high')).toBe(second.start.passes.high.pixelRatio)
})
test('unmatched lighting draws with the first pipeline and leaves the file intact', () => {
  const modern = { ...plainLook(), name: 'studio', lighting: 'physical' as const }
  const pipelines = selectLook3D([modern, plainLook()], new Map(), 'modern')
  pipelines.setLook3D({ lighting: 'unavailable', atmosphere: 'night', textures: 'palette' })
  expect(pipelines.current()).toBe('studio')
  expect(pipelines.look3D().lighting).toBe('unavailable')
  pipelines.setLook3D('vintage')
  expect(pipelines.look3D().textures).toBe('palette')
  expect(pipelines.current()).toBe('studio')
  expect(pipelines.look3D().lighting).toBe('retro')
  pipelines.setLook3D('plain')
  pipelines.setLook3D('modern')
  expect(pipelines.look3D().lighting).toBe('physical')
})
test('Plain uploads built meshes once, refreshes opacity and releases every buffer on switch', () => {
  const backend = batchStore3D()
  let uploads = 0,
    releases = 0
  backend.createGeometry = (geometry) => {
    uploads++
    geometry.live!.release = () => releases++
    return geometry
  }
  const mesh = {
    owner: 7,
    positions: new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]),
    normals: new Float32Array(9),
    tangents: new Float32Array(9),
    uv: new Float32Array(6),
    lightmapUV: new Float32Array(6),
    sky: new Uint8Array(3),
    bentNormals: new Int8Array(6),
  }
  let alpha = 1
  const scene = { meshes: [mesh], opacity: (owner: number) => (owner === 7 ? alpha : 1) }

  const built = plainMeshes3D()
  built.open(backend, scene)
  const draw = () => built.draw(new Float32Array(16), { x: 0, y: 0, z: 0 })[0]!
  const first = draw()
  for (const value of [1, 0.5, 0]) {
    alpha = value
    const batch = draw()
    expect(batch.uniforms[19]).toBe(value)
    expect(batch.uniforms[35]).toBe(7)
    expect(batch.geometry).toBe(first.geometry)
  }
  expect(uploads).toBe(1)
  expect(backend.bytes()).toBe(3 * 11 * 4)
  built.close()
  expect(releases).toBe(1)
  expect(backend.bytes()).toBe(0)
  built.open(backend, scene)
  expect(draw().geometry.program).toBe(first.geometry.program)
  built.close()
  expect(releases).toBe(2)
  expect(backend.bytes()).toBe(0)
})

test('WebGL2 offers all retro and painted tiers and limits physical shading to Low on the same definition', () => {
  const gpu = { api: 'webgl2' } as RenderOwner['gpu']
  const selection = selectLook3D([createLook(modernPreset)], new Map(), 'vintage', undefined, gpu)
  expect(selection.current()).toBe('modern')
  expect(selection.look3D().lighting).toBe('retro')
  expect(selection.look3D().passes.low.bloom).toBe(1)
  expect(selection.qualities()).toEqual(['low', 'medium', 'high', 'ultra'])
  selection.setLook3D({ lighting: 'painted' })
  expect(selection.qualities()).toEqual(['low', 'medium', 'high', 'ultra'])
  selection.setLook3D({ lighting: 'physical' })
  expect(selection.look3D().passes.low.bloom).toBe(1)
  expect(selection.qualities()).toEqual(['low'])
})

test('WebGL2 fits every changed program line to A4 and preserves the three sizes', () => {
  const modern = createLook(modernPreset)
  const gpu = { api: 'webgl2' } as RenderOwner['gpu']
  const selection = selectLook3D([modern], new Map(), 'modern', undefined, gpu)
  expect(selection.qualities()).toEqual(['low'])
  expect(selection.lowered()).toContainEqual({
    pass: 'shadowReach',
    from: 8,
    to: 16,
    reason: expect.stringContaining('A4'),
  })
  expect(selection.lowered()).toContainEqual({
    pass: 'clusteredLights',
    from: true,
    to: false,
    reason: expect.stringContaining('A4'),
  })
  for (const preset of Object.values(qualityPresets)) {
    const sizes = {
      outlineSeams: true,
      bloomKeys: { brightness: [1, 2], warmth: [-1, -1] } as const,
      pixelRatio: 1.7,
      resolutionScale: 0.8,
      minimumScale: 0.55,
      lineScale: 1.5,
      lineDistance: { near: 2, far: 8, farScale: 0.5 },
    }
    const file = { ...preset, ...sizes }
    const fit = modern.fit(gpu, file)
    expect(fit.passes).toEqual({ ...qualityPresets.low, ...sizes })
    const changes = (Object.keys(qualityPresets.low) as (keyof typeof file)[]).filter(
      (key): key is Exclude<keyof typeof file, keyof typeof sizes> =>
        !Object.hasOwn(sizes, key) && file[key] !== qualityPresets.low[key],
    )
    expect(fit.lowered).toEqual(
      changes.map((pass) => ({
        pass,
        from: file[pass],
        to: qualityPresets.low[pass],
        reason: expect.stringContaining('A4'),
      })),
    )
    expect(modern.fit({ ...gpu, api: 'webgpu' }, file)).toEqual({ passes: file, lowered: [] })
  }
})
