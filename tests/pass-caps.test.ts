import { expect, test } from 'bun:test'
import { shaderInput, targetSet, type RenderOwner } from '../packages/core/src/render.ts'
import { makeBuffer } from '../packages/core/src/render/pictures/buffers.ts'
import { makeTexture } from '../packages/core/src/render/pictures/textures.ts'
import { lookPresets, type LookSettings } from '../packages/3d/src/look/appearance-settings.ts'
import { adaptLook3D } from '../packages/3d/src/look/adapter.ts'
import { definitionOf, plainLook, type ViewControls } from '../packages/3d/src/look-definition/definition.ts'
import { createLook, modern, vintage } from '../packages/3d/src/look.ts'

import { clearSplats } from '../packages/3d/src/render-graph/passes/scene.ts'
import type { CardLayer } from '../packages/3d/src/render-graph/late.ts'
import type { RenderNode, ScenePass } from '../packages/3d/src/render-graph/types.ts'
import { frame } from '../packages/3d/tests/features/render-graph/frame.ts'

// K23 freezes existing overruns, including the second bloom chain on authored mesh cards.
// See docs/superpowers/audits/m4b-0-baseline.md for the split of NodeTrace.passes.
const tiers = ['low', 'medium', 'high', 'ultra'] as const
const caps = {
  plain: {
    low: { passes: 3, smaller: 0, compute: 0 },
    medium: { passes: 3, smaller: 0, compute: 0 },
    high: { passes: 3, smaller: 0, compute: 0 },
    ultra: { passes: 3, smaller: 0, compute: 0 },
  },
  retro: {
    low: { passes: 4, smaller: 0, compute: 0 },
    medium: { passes: 4, smaller: 0, compute: 0 },
    high: { passes: 6, smaller: 0, compute: 0 },
    ultra: { passes: 6, smaller: 0, compute: 0 },
  },
  painted: {
    low: { passes: 4, smaller: 0, compute: 0 },
    medium: { passes: 4, smaller: 0, compute: 0 },
    high: { passes: 6, smaller: 0, compute: 0 },
    ultra: { passes: 6, smaller: 0, compute: 0 },
  },
  physical: {
    low: { passes: 5, smaller: 0, compute: 0 },
    medium: { passes: 8, smaller: 14, compute: 1 },
    high: { passes: 9, smaller: 20, compute: 3 },
    ultra: { passes: 9, smaller: 28, compute: 3 },
  },
} satisfies Record<LookSettings['lighting'], Record<(typeof tiers)[number], ReturnType<typeof countPasses>>>

function hasCaps(lighting: LookSettings['lighting']): lighting is keyof typeof caps {
  return Object.hasOwn(caps, lighting)
}

const texture: RenderOwner['texture'] = (name, description) => makeTexture(name, description, () => {})
const buffer: RenderOwner['buffer'] = (name, use, data, size = 1) => makeBuffer(name, use, data, size, () => {})
const read = (name: string) => shaderInput({ name, type: 'texture' }).node

function countingOwner(cardTargets: string[]) {
  const targets = targetSet(texture, () => 0)
  targets.resize(640, 360)
  return {
    targets,
    texture,
    buffer,
    gpu: { api: 'webgpu', limits: { maxTextureSize: 8192 } },
    globalUniforms: { declare() {}, set() {} },
    target(colours: { name: string }[]) {
      cardTargets.push(colours[0]!.name)
    },
    renderer: { domElement: targets, setRenderTarget() {}, setClearColor() {}, clear() {}, render() {} },
  } as unknown as RenderOwner
}

function countPasses(owner: RenderOwner, nodes: readonly RenderNode[], cardTargets: string[]) {
  const counts = { passes: 0, smaller: 0, compute: 0 }
  for (const node of nodes) {
    let compute = false
    const outputs = node.build({
      owner,
      read,
      previous: read,
      compute() {
        compute = true
      },
      scene(pass: ScenePass & { layer?: CardLayer }) {
        const { draws, layer } = pass
        // Shadows have a separate atlas budget. This walkthrough has no sorted splats.
        if (draws === 'shadow-casters' || pass === clearSplats) return {}
        if (layer) {
          cardTargets.length = 0
          const steps = layer.draw({} as Parameters<CardLayer['draw']>[0], frame(640, 360))
          expect(cardTargets).toHaveLength(steps)
          for (const target of cardTargets) {
            if (target.startsWith('late-bloom-')) counts.smaller++
            else counts.passes++
          }
          layer.destroy()
        } else counts.passes++
        return {}
      },
    })
    if (compute || node.compute) counts.compute++
    // Scene attachments were counted together above. Each remaining output draws a screen quad.
    for (const [name, output] of Object.entries(outputs)) {
      if (!output) continue
      if (name.startsWith('bloom-') || ['grid', 'meter', 'horizontal', 'ambient'].includes(name)) counts.smaller++
      else counts.passes++
    }
  }
  return counts
}

const plain = plainLook()
const automata = plainLook('automata')
const painted = { ...vintage, id: 'painted', lighting: 'painted' } as const
const definitions = [createLook(painted), createLook(modern), createLook(vintage), plain, automata]
const presets: Record<string, LookSettings> = { ...lookPresets, painted, plain: plain.start, automata: automata.start }
for (const [name, preset] of Object.entries(presets))
  for (const tier of tiers)
    test(name + ' stays within the ' + tier + ' pass caps', async () => {
      const look =
        definitions.find((entry) => entry.name === name) ??
        definitions.find((entry) => entry.lighting === preset.lighting)!
      expect(preset.passes[tier].reflections).toBe('off')
      expect(preset.passes[tier].lightmapFilter).toBe('bilinear')
      expect(preset.passes[tier].volumetricFog).toBe('off')
      expect(look.lighting).toBe(preset.lighting)
      if (!hasCaps(preset.lighting)) throw new Error(`Missing pass caps for ${preset.lighting}`)
      expect(preset.filters.filter((filter) => filter.on && filter.name !== 'grade')).toEqual([])
      const cardTargets: string[] = []
      const owner = countingOwner(cardTargets)
      const state = await definitionOf(look)!.load(owner, {} as ViewControls, null)
      const { passes } = look.fit(owner.gpu, preset.passes[tier])
      state.configure?.(adaptLook3D(preset, tier, false))
      const nodes = look.nodes(owner, preset, passes)
      try {
        const counts = countPasses(owner, nodes, cardTargets)
        expect(counts.passes).toBeGreaterThan(0)
        for (const key of ['passes', 'smaller', 'compute'] as const)
          expect(counts[key], `${name} ${tier} ${key}`).toBeLessThanOrEqual(caps[preset.lighting][tier][key])
      } finally {
        for (const node of nodes) node.destroy?.()
        state.releaseScene?.()
        owner.targets.destroy()
      }
    })
