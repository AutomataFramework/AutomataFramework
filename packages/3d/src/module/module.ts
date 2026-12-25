import { attachTo3D, rig3D } from '../rig/rig.ts'
import { pose3D, clips3D } from '../rig/pose.ts'
import {
  contentValue,
  group,
  rendererShared,
  shaderKind,
  type ContentKind,
  type Module,
  type Renderer,
  type RendererKey,
  type SimulationView,
  type ShaderModule,
} from '@automataframework/core'
import { commands3D, drawScene3D } from '../draw/commands.ts'
import { camerasKind3D } from '../cameras/settings.ts'
import { motionKinds3D } from '../figure-content/motion.ts'
import { figureKinds3D } from '../figure-content/schema.ts'
import { effectKinds3D } from '../effects/schema.ts'
import { prefabReferences } from '../prefabs/links.ts'
import { type Prefab3D, sceneKinds3D, prop3D, blueprint3D, material3D } from '../scene/schema-entry.ts'
import { sectorsKinds3D } from '../scene/sectors.ts'
import { resolveScene3D, type ResolvedScene3D } from '../scene/resolve.ts'
import { readBuiltScene3D } from '../built-scene/read.ts'
import { readLightField3D } from '../light/field.ts'
import { look3D, atmosphere3D, type LookSettings3D, type Atmosphere3D } from '../look/appearance-settings.ts'
import { scene3D } from './scene.ts'
import { sceneSubjects3D } from './subjects.ts'
import { adapterOf, type LookDefinition3D } from './adapter.ts'
import type { Surface3D, Stage3D } from '../stage/stage.ts'
import type { FrameDraws3D } from '../stage/frame.ts'

export type ModuleOptions3D<Source extends ShaderModule = ShaderModule> = {
  looks: readonly LookDefinition3D[]
  shaders?: readonly Source[]
  scene?: string
  look?: string
  beforeDraw3D?(draws: FrameDraws3D, renderer: Renderer): void
}
export type Render3D = Stage3D
type Opened = Surface3D & { scene?: ResolvedScene3D }
export const render3D: RendererKey<Render3D> = rendererShared<Render3D>('render3D', {
  create: () => ({}) as Render3D,
  shutdown: (stage) => (stage as Partial<Opened>).shutdown?.(),
  stop: (stage) => stage.release?.(),
})

const kinds: readonly ContentKind[] = Object.freeze([
  figureKinds3D.figure3D,
  ...Object.values(motionKinds3D),
  scene3D,
  sceneKinds3D.prefab3D,
  prop3D,
  blueprint3D,
  material3D,
  look3D,
  atmosphere3D,
  effectKinds3D.effects3D,
  camerasKind3D,
  ...Object.entries(sectorsKinds3D).map(([name, schema]) => ({ name, schema, format: 1, path: 'content' })),
])

type Reader = NonNullable<Renderer['read']>
type Manifest = NonNullable<Renderer['manifest']>
async function readAppearance(manifest: Manifest, read: Reader) {
  const looks = new Map<string, LookSettings3D>()
  const atmospheres = new Map<string, Atmosphere3D>()
  await Promise.all(
    manifest.content.map(async (entry) => {
      if (entry.kind !== 'look3D' && entry.kind !== 'atmosphere3D') return
      const file = JSON.parse(await (await read(entry.path)).text())
      if (entry.kind === 'look3D') looks.set(entry.id, contentValue(look3D, file))
      else atmospheres.set(entry.id, contentValue(atmosphere3D, file))
    }),
  )
  return { looks, atmospheres }
}

async function readScene(manifest: Manifest, read: Reader, id: string) {
  const file = manifest.content.find((entry) => entry.id === id && entry.kind === 'scene3D')
  if (file) {
    const data = JSON.parse(await (await read(file.path)).text())
    const scene = contentValue(scene3D, data)
    const prefabs = new Map<string, Prefab3D>()
    const pending = prefabReferences(scene)
    for (const { id: name } of pending) {
      if (prefabs.has(name)) continue
      const entry = manifest.content.find((item) => item.id === name && item.kind === 'prefab3D')
      if (!entry) throw Error('Missing prefab ' + name)
      // oxlint-disable-next-line no-await-in-loop -- each prefab supplies the next names to read.
      const prefab = contentValue(sceneKinds3D.prefab3D, JSON.parse(await (await read(entry.path)).text()))
      prefabs.set(name, prefab)
      pending.push(...prefabReferences(prefab))
    }
    return { content: resolveScene3D(scene, undefined, Object.fromEntries(prefabs)) }
  }
  const root = 'built/' + id + '/'
  const bytes = async (name: string) => new Uint8Array(await (await read(root + name)).arrayBuffer())
  const [lightBytes, shell, anatomy] = await Promise.all([bytes('light.bin'), bytes('shell.glb'), bytes('anatomy.glb')])
  const light = readLightField3D(lightBytes)
  return { light, built: readBuiltScene3D(shell, { light, anatomy }) }
}

type Subjects = ReturnType<typeof sceneSubjects3D>
function begin(simulation: SimulationView, renderer: Renderer, subjects?: Subjects) {
  const stage = renderer.shared(render3D) as Opened
  stage.begin()
  if (stage.scene) drawScene3D(renderer, subjects?.movedScene(simulation) ?? stage.scene)
}

export function module3D<Source extends ShaderModule = ShaderModule>(
  options: ModuleOptions3D<Source>,
): Module & { readonly shaders: readonly Source[] } {
  const shaders = options.shaders ?? []
  const names = shaders.map((source) => source.name)
  const subjects = options.scene === undefined ? undefined : sceneSubjects3D(options.scene)
  return {
    name: '3d',
    shaders,
    offers: { shaders: names },
    build(engine) {
      if (!options.looks.length) throw Error('Give module3D at least one look.')
      engine
        .kinds(...kinds, shaderKind(names))
        .traits(rig3D, pose3D, clips3D, attachTo3D)
        .shared(render3D, commands3D, ...(subjects?.keys ?? []))
        .subjects(...(subjects ? [subjects.finder] : []))
        .systems({
          onPrepare: [
            group('begin 3D', [(simulation, renderer) => begin(simulation, renderer, subjects)], { before: ['*'] }),
            group(
              'place lights 3D',
              [(_simulation, renderer) => (renderer.shared(render3D) as Opened).prepareLights()],
              { after: ['*'] },
            ),
          ],
          onDraw: [
            group('present 3D', [(renderer) => (renderer.shared(render3D) as Opened).present()], { after: ['*'] }),
          ],
        })
    },
    async openRenderer(renderer) {
      const { manifest, read, parent, canvas } = renderer
      if (!manifest || !read) throw Error('Opening module3D needs a manifest and a file reader.')
      renderer.shared(commands3D)
      const stage = renderer.shared(render3D) as Opened
      const { openSurface3D } = await import('../stage/stage.ts')
      const adapters = options.looks.map(adapterOf)
      const looks = await Promise.all(adapters.map((adapter) => adapter.open()))
      const room = options.scene ? await readScene(manifest, read, options.scene) : undefined
      if (room?.content) stage.scene = room.content
      if (room?.light) await Promise.all(looks.map((look) => look.environment?.(room.light)))
      const scene = room?.built ?? adapters.find((adapter) => adapter.scene)?.scene
      const appearance = await readAppearance(manifest, read)
      const look = options.look ?? manifest.look3D ?? options.looks[0]!.name
      await openSurface3D(
        renderer,
        { parent, manifest, read, pixelArt: false, ...(canvas && { canvas }) },
        { ...options, looks, scene: scene ?? null, look, appearance },
        stage,
      )
      renderer.setStage?.(stage, stage.timeUpdate)
    },
  }
}
