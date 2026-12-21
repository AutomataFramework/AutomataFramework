import * as core from '@automataframework/core'
import * as studio from '@automataframework/3d'
import { controls3D } from '@automataframework/3d/scene'
import { automataBase3D } from '@automataframework/base-3d'
import { vintageLook3D, vintageBox3D } from '@automataframework/vintage-3d'
import { playInput } from '../../../shell/src/features/play-input/input.ts'
import { readBuiltWorld3D } from '../../../worlds/src/index.ts'
import * as physics from '../../../physics/src/index.ts'
export const at = (x: number, y: number, z: number) => ({ x, y, z })
const file = (name: string) => fetch('built/courtyard/' + name)
const read = async (path: string) => (await fetch(path)).blob()
export async function room(opacity: (id: string) => number) {
  const bytes = async (name: string) => new Uint8Array(await (await file(name)).arrayBuffer())
  const world = readBuiltWorld3D(await (await file('world.json')).json(), await (await file('colliders.json')).json())
  const lightField = studio.readLightField3D(await bytes('light.bin'))
  const anatomy = await bytes('anatomy.glb')
  const built = studio.readBuiltScene3D(await bytes('shell.glb'), { light: lightField, anatomy })
  const owners = new Map(world.walls.map((item) => [item.owner, item.id]))
  const props: { id: string; position3D: core.Vector3D; size3D: core.Vector3D }[] = []
  const meshes = [...built.meshes]
  function box(id: string, m: Parameters<typeof vintageBox3D>[0], position3D: core.Vector3D, size3D: core.Vector3D) {
    const owner = 1000 + props.length
    owners.set(owner, id)
    props.push({ id, position3D, size3D })
    meshes.push(vintageBox3D(m, position3D, size3D, owner))
  }
  box('post', 'wood', at(-2, 1.25, 1.6), at(0.28, 2.5, 0.28))
  box('rail', 'brass', at(0, 1.65, 1.6), at(2, 0.14, 0.16))
  for (const x of [-0.92, 0.92]) box('support' + x, 'iron', at(x, 0.8, 1.6), at(0.11, 1.6, 0.12))
  box('column', 'stone', at(2, 2, 1.6), at(0.58, 4, 0.58))
  for (const x of [-6, -3, 0, 3, 6]) {
    box('pier' + x, 'wood', at(x, 2.5, -6.7), at(0.4, 5, 0.46))
    box('sconce' + x, 'brass', at(x, 2.4, -6.31), at(0.52, 0.8, 0.32))
    box('lamp' + x, 'glow', at(x, 2.4, -6.12), at(0.4, 0.65, 0.1))
    box('panel' + x, 'iron', at(x, 4.4, -6.38), at(3, 0.23, 0.38))
  }
  const look = vintageLook3D({ lightField, opacity: (owner) => opacity(owners.get(owner) ?? '') })
  look.update({
    pointLights:
      world.sectors.length > 1
        ? [-4, 0, 4].map((x) => ({
            position3D: at(x, 3, 1.8),
            colour: [1, 0.83, 0.61] as const,
            radius: 6,
            strength: 1.5,
          }))
        : [],
    sun: { sunKey: 'day', direction3D: at(-1, 0.79, 0.61), colour: [1, 0.9, 0.71], strength: 1.05, shadowRadius: 7 },
  })
  const open = studio.openStage3D({ looks: [look], scene: { meshes } })
  const manifest: core.Manifest = await (await fetch('automata.json')).json()
  manifest.assets = automataBase3D.map((f) => f.asset)
  const own = core.createContext(),
    parent = document.querySelector('main')!
  const stage = await core.provide(own, () => open({ parent, pixelArt: false, read, manifest }))
  const controls: core.Controls = await (await fetch('controls.json')).json()
  controls.actions.push(...controls3D.slice(1))
  const input = playInput(stage, controls, core.defaultBindings(controls))
  input.reader!.inPlay(true)
  onkeydown = (e) => e.key === 'Escape' && document.pointerLockElement && document.exitPointerLock()
  const engine = await physics.loadPhysics3D()
  function init() {
    physics.startPhysics3D(engine)
    for (const { id, body3D } of world.bodies) physics.addBody3D(id, body3D, at(0, 0, 0))
    for (const { id, size3D, position3D } of props)
      physics.addBody3D(id, { type: 'fixed', shapes: [{ shape: 'box', size3D, layer: 'props' }] }, position3D)
  }
  const fadeable = world.bodies.filter((item) => item.fadeable).map((item) => item.id)
  return { own, parent, stage, input, init, fadeable }
}
