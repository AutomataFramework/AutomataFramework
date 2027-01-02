import { expect, test } from 'bun:test'
import { chromaticAberrationFilter, lensFlareFilter } from '../../src/index.ts'
import { adaptLook3D } from '../../src/look/adapter.ts'
import { lookSettings, qualityPresets, atmosphere, atmospherePresets } from '../../src/look/appearance-settings.ts'
import { passNotes3D } from '../../src/look/notes.ts'
import { fit } from '../../src/look-engine/fit/fit.ts'
import { enabledFilters } from '../../src/lens/filters/presentation.ts'
import { screenFilters } from '../../src/filters/nodes.ts'
import { makeTexture } from '../../../core/src/render/pictures/textures.ts'
import { targetSet, type RenderOwner } from '@automataframework/core/render'

const access = { lessMotion: false, lessFlashing: false }
const frame = { width: 8, height: 4, tick: 0, tickProgress: 0, milliseconds: 0 }

test('zero strength retains the original screen bytes and less motion cancels only colour separation', () => {
  for (const filter of [chromaticAberrationFilter(), lensFlareFilter()]) {
    const { name, settings, space } = filter
    const display = name === 'chromaticAberration'
    expect(space).toBe(display ? 'display' : 'scene')
    expect(settings.schema.parse({})).toEqual({ strength: 0 })
    expect(settings.schema.safeParse({ strength: -1 }).success).toBe(false)
    const enabled = { name, id: name, on: true, settings: { strength: 1 } }
    for (const entry of [
      { ...enabled, settings: {} },
      { ...enabled, settings: { strength: 0 } },
      { ...enabled, on: false },
    ]) {
      const steps = enabledFilters([entry], false)
      const result = screenFilters({} as RenderOwner, [filter], steps, undefined, () => 0, qualityPresets.low)
      expect(result.nodes).toHaveLength(0)
      expect(result.output()).toBe('screen')
    }
    const safe = filter.safe!(enabled.settings, { ...access, lessMotion: true })
    expect(filter.uniforms(safe, frame)[0]! + 0).toBe(display ? 0 : 1)
    expect(enabledFilters([enabled], true)).toEqual(display ? [] : [enabled])
    expect(filter.uniforms(filter.safe!(enabled.settings, access), frame)[0]! + 0).toBe(1)
  }
})

test('grade presets retain boolean behavior and strengthen only the requested grade', () => {
  const air = atmospherePresets.day!
  for (const deband of ['off', 'light', 'strong', false, true] as const) {
    expect(atmosphere.schema.parse({ ...air, grade: { deband } }).grade).toEqual({ deband })
    const filters = [{ id: 'grade', name: 'grade', settings: { deband }, on: true }]
    const { grade } = adaptLook3D(lookSettings('modern', { filters }), 'medium', false)
    expect(grade.deband).toBe(deband !== false && deband !== 'off')
    expect(!!grade.strongDeband).toBe(deband === 'strong')
  }
  expect(air.grade).toEqual(adaptLook3D(lookSettings('modern'), 'medium', false).grade)
  expect(Object.values(qualityPresets).map((pass) => pass.antiAliasing)).toEqual([
    'fast',
    'temporal',
    'temporal',
    'temporal',
  ])
})

test('edge smoothing reads the screen, needs float targets and releases its output', () => {
  const gpu = {
    api: 'webgl2' as const,
    name: 'test',
    features: new Set<string>(),
    limits: { maxTextureSize: 4096, maxColourTargets: 4, storageBuffers: 0 },
  }
  for (const lighting of ['physical', 'retro', 'painted'] as const) {
    const look = lookSettings('vintage', { lighting })
    const request = { ...look.passes.low, antiAliasing: 'edges' as const }
    expect(fit(gpu, request, lighting).passes.antiAliasing).toBe('off')
    const capable = { ...gpu, features: new Set(['EXT_color_buffer_half_float']) }
    const { passes } = fit(capable, request, lighting)
    expect(passes.antiAliasing).toBe('edges')
    expect(passNotes3D(look, passes).unread).not.toContain('antiAliasing')
    const live = new Set<string>()
    const targets = targetSet(
      (name, description) => {
        live.add(name)
        return makeTexture(name, description, () => live.delete(name))
      },
      () => 0,
    )
    targets.resize(8, 4)
    targets.add('screen', { format: 'rgba8unorm' })
    const { nodes, output } = screenFilters({ targets } as RenderOwner, [], [], undefined, () => 0, passes)
    expect(nodes[0]?.reads).toEqual(['screen'])
    expect(output()).toBe('edge-aa')
    targets.get(output())
    expect(live.size + 0).toBe(2)
    targets.destroy()
    expect(live.size + 0).toBe(0)
  }
})
