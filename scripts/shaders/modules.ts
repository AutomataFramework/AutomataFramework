import {
  depthReader,
  grade,
  openRenderOwner,
  pipelineEntry,
  targetWriter,
  type DrawState,
  type GeometryKind,
  type ShaderSource,
  type TextureFormat,
} from '../../packages/core/src/render.ts'
import { automataLook } from '../../packages/3d/src/shaders/plain/automata.ts'
import { spriteCard2D, spriteState2D } from '../../packages/2d/src/shaders/sprite-card.ts'
import { plainCard } from '../../packages/3d/src/shaders/plain/card.ts'
import { plainLook } from '../../packages/3d/src/shaders/plain/look.ts'
import { plainMesh } from '../../packages/3d/src/shaders/plain/mesh.ts'
import { plainScene } from '../../packages/3d/src/shaders/plain/scene.ts'
import { plainSplat } from '../../packages/3d/src/shaders/plain/splat.ts'
import { vintageScreen } from '../../packages/3d/src/shaders/vintage/screen/screen.ts'
import { vintageRain } from '../../packages/3d/src/shaders/vintage/scene/rain.ts'
import { vintageMesh } from '../../packages/3d/src/shaders/vintage/figures/figure.ts'
import { vintageSplat } from '../../packages/3d/src/shaders/vintage/figures/splat.ts'
import { vintageScene, vintageDecal } from '../../packages/3d/src/shaders/vintage/scene/scene.ts'

type Module = {
  source: ShaderSource
  targets: readonly TextureFormat[]
  geometry(features: readonly string[]): GeometryKind
  state?: DrawState
}
const surface: readonly TextureFormat[] = ['rgba8unorm', 'rgba8unorm', 'depth24plus']
const step: Omit<Module, 'source'> = {
  targets: ['rgba8unorm'],
  geometry: () => 'screen',
  state: { depth: { test: false, write: false } },
}
/** Every TSL module that is a whole program, by the name of its export. The check fails when one is not here. */
const modules: Record<string, Module> = {
  depthReader: { source: depthReader, ...step },
  grade: { source: grade, ...step },
  targetWriter: { source: targetWriter, targets: surface, geometry: () => 'screen' },
  automataLook: { source: automataLook, ...step },
  plainLook: { source: plainLook, ...step },
  spriteCard2D: { source: spriteCard2D, targets: [], geometry: () => 'sprite2D', state: spriteState2D },
  plainCard: { source: plainCard, targets: surface, geometry: () => 'card' },
  plainScene: { source: plainScene, targets: surface, geometry: () => 'mesh' },
  plainMesh: {
    source: plainMesh,
    targets: surface,
    geometry: (features) => (features.includes('SKINNED') ? 'skinned' : 'mesh'),
  },
  plainSplat: {
    source: plainSplat,
    targets: surface,
    geometry: (features) => (features.includes('SKINNED') ? 'skinnedSplat' : 'splat'),
  },
  vintageScene: { source: vintageScene, targets: surface, geometry: () => 'mesh' },
  vintageDecal: { source: vintageDecal, targets: surface, geometry: () => 'mesh', state: { blend: 'over' } },
  vintageMesh: { source: vintageMesh, targets: surface, geometry: () => 'skinned' },
  vintageSplat: { source: vintageSplat, targets: surface, geometry: () => 'skinnedSplat' },
  vintageRain: { source: vintageRain, targets: surface, geometry: () => 'splat', state: { blend: 'over' } },
  vintageScreen: { source: vintageScreen, ...step },
}

/** Every set of features, from none to all. */
const choices = (features: readonly string[]) =>
  Array.from({ length: 2 ** features.length }, (_, mask) => features.filter((_feature, bit) => (mask >> bit) & 1))

async function digest(text: string) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)))
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
}

/** Builds every module with every choice, and gives one line for each program with the hashes of its two texts. */
export async function buildModules(api: 'webgpu' | 'webgl2') {
  const owner = await openRenderOwner(document.createElement('canvas'), api === 'webgl2' ? { api } : {})
  try {
    const { programs, gpu } = owner
    if (gpu.api !== api) throw Error(`The check asked for ${api} and got ${gpu.api}.`)
    programs.add(Object.values(modules).map(({ source }) => source))
    const lines: string[] = []
    for (const { source, targets, geometry, state } of Object.values(modules))
      for (const features of choices(source.features)) {
        const entry = pipelineEntry(source, {
          choice: { features },
          ...(state && { state }),
          targets,
          geometry: geometry(features),
        })
        // oxlint-disable-next-line no-await-in-loop -- the manager builds one entry at a time
        await programs.build(entry)
        const { vertex, fragment } = programs.text(entry.id)!
        // oxlint-disable-next-line no-await-in-loop
        lines.push(`${api} | ${entry.id} | ${await digest(vertex)} ${await digest(fragment)}`)
      }
    return { names: Object.keys(modules), lines, gpu: gpu.name }
  } finally {
    await owner.destroy()
  }
}
