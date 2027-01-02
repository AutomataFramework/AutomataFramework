import { expect, test } from 'bun:test'
import { targetSet, type RenderOwner } from '@automataframework/core/render'
import { makeTexture } from '../../../core/src/render/pictures/textures.ts'
import { qualityPresets, passes } from '../../src/appearance/passes.ts'
import { fit } from '../../src/look-engine/fit/fit.ts'
import { motionPreference } from '../../src/look/adapter.ts'
import { offlineShader } from '../lib/offline-shader.ts'
import { reconstruct } from '../../src/lens/upscale/temporal.ts'
import { lensNodes } from '../../src/lens/filters/presentation.ts'

const gpu = {
  api: 'webgl2' as const,
  name: 'test',
  features: new Set<string>(),
  limits: { maxTextureSize: 4096, maxColourTargets: 4, storageBuffers: 0 },
}

test('upscale defaults to off and rejects requests beyond the tier ceiling', () => {
  for (const tier of ['low', 'medium', 'high', 'ultra'] as const) {
    expect(qualityPresets[tier].upscale).toBe('off')
    expect(passes.parse({})[tier].upscale).toBe('off')
    const accepts = (upscale: string) => passes.safeParse({ [tier]: { upscale } }).success
    expect(accepts('spatial')).toBe(true)
    expect(accepts('temporal')).toBe(tier === 'high' || tier === 'ultra')
    expect(accepts('other')).toBe(false)
  }
})

test('less motion drops camera trails independently of reconstruction on WebGL2', () => {
  for (const upscale of ['spatial', 'temporal'] as const) {
    const settings = { ...qualityPresets.high, upscale, motionBlur: 'photo' as const }
    const capable = { ...gpu, features: new Set(['EXT_color_buffer_float']) }
    const result = fit(capable, settings, 'physical')
    expect(motionPreference(result, false).passes.motionBlur).toBe('photo')
    const reduced = motionPreference(result, true)
    expect(reduced.passes).toMatchObject({ upscale, motionBlur: 'off' })
    expect(fit(gpu, settings, 'retro').passes.upscale).toBe(upscale)
  }
})

test('only temporal holds a second picture and a resize forgets it', () => {
  for (const upscale of ['off', 'spatial', 'temporal'] as const) {
    let frame = 0
    const live = new Set<object>()
    const targets = targetSet(
      (name, description) => {
        const resource = makeTexture(name, description, () => live.delete(resource))
        live.add(resource)
        return resource
      },
      () => frame,
    )
    const display = { width: 16, height: 8 }
    const owner = { targets, gpu, renderer: { domElement: display } } as unknown as RenderOwner
    targets.resize(8, 4)
    targets.add('screen', { format: 'rgba8unorm' })
    const { nodes, source } = lensNodes(owner, { ...qualityPresets.high, upscale }, [])
    expect(nodes.length).toBe(Number(upscale !== 'off'))
    expect(targets.get(source).description.width).toBe(upscale === 'off' ? 8 : 16)
    expect(targets.hasHistory(source)).toBe(upscale === 'temporal')
    expect(targets.previous(source)).toBeUndefined()
    frame++
    targets.get(source)
    expect(!!targets.previous(source)).toBe(upscale === 'temporal')
    targets.resize(4, 2)
    expect(targets.previous(source)).toBeUndefined()
    expect(live.size).toBe(0)
    targets.destroy()
  }
})

test('RST-23 bounds the extra WebGL2 reconstruction pass independently of Vintage lighting', () => {
  for (const temporal of [false, true]) {
    const pass = reconstruct('output', 'image', temporal, true)
    const names = temporal ? [...pass.reads, 'history'] : pass.reads
    const program = offlineShader(
      {
        name: pass.name,
        features: [],
        parameters: [],
        inputs: names.map((name) => ({ name, type: 'texture' })),
        build({ input }) {
          const nodes = pass.build({
            read: input,
            previous: () => input('history'),
            owner: {} as RenderOwner,
            scene() {
              throw Error('Expected a screen pass')
            },
            compute() {
              throw Error('WebGL2 cannot run compute')
            },
          })
          return { colour: nodes.output! }
        },
      },
      true,
      [],
    )
    const textures = program.fragment.match(/uniform .*?sampler\w+/g) ?? []
    expect(textures.length).toBe(names.length)
    expect(textures.length).toBeLessThanOrEqual(16)
    const vectors = [...program.fragment.matchAll(/(?:bool|float|[iu]?vec[234]|mat[234])\s+\w+(?:\[(\d+)\])?;/g)]
    expect(vectors.reduce((count, match) => count + Number(match[1] ?? 1), 0)).toBeLessThanOrEqual(224)
  }
})
