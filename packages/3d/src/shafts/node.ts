import type { QualityLevel } from '@automataframework/core'
import type { Node, TextureNode } from 'three/webgpu'
import { screenUV } from 'three/tsl'
import type { PassSettings } from '../appearance/types.ts'
import type { RenderNode } from '../render-graph/types.ts'
import type { Screen } from '../render-graph/passes/screen.ts'
import { lightRows } from '../shaders/shared/shadows/layout.ts'
import { lightShafts } from './march.ts'

export type ShaftView = { lights: Float32Array; film: Float32Array; tier?: QualityLevel; retro?: boolean }

export function shaftPass(settings: PassSettings, view: ShaftView): Screen | undefined {
  if (settings.lightShafts !== 'screen' || !settings.shadowCascades || settings.sunShadow === 'off') return
  if (settings.volumetricFog === 'froxel' && settings.fogModel === 'height') return
  return {
    name: lightShafts.name,
    source: lightShafts,
    output: 'shafts',
    inputs: {
      film: view.film,
      lights: view.lights.subarray(0, lightRows.points.x),
      shadows: view.retro ? 'shadow' : 'shadows',
      depth: 'depth',
    },
    choice: {
      features: settings.sunShadow === 'map' ? ['SUN_MAP'] : [],
      parameters: { steps: view.tier === 'ultra' ? 32 : 16 },
    },
  }
}

// Without temporal history, upsample into the existing presenter. Keep scene detail at full size.
export function presentShafts(nodes: RenderNode[]) {
  const index = nodes.findIndex((node) => node.writes.includes('screen'))
  const node = nodes[index]!
  nodes[index] = {
    ...node,
    reads: [...node.reads, 'shafts'],
    build(context) {
      const result = node.build(context)
      const light = (context.read('shafts') as TextureNode).sample(screenUV)
      return { ...result, screen: (result.screen as Node<'vec4'>).add(light) }
    },
  }
}
