import * as core from '@automataframework/core'
import * as studio from '@automataframework/3d'
import { vintageLook3D, vintageBox3D } from '@automataframework/vintage-3d'
import { readBuiltWorld3D } from '../../../worlds/src/index.ts'
import * as physics from '../../../physics/src/index.ts'
export const at = (x: number, y: number, z: number) => ({ x, y, z })
const file = (name: string) => fetch('built/courtyard/' + name)
export async function waymark() {
  const image = await createImageBitmap(await (await fetch('textures/waymark/waymark.vintage.png')).blob())
  const { width, height } = image
  const context = new OffscreenCanvas(width, height).getContext('2d')!
  context.drawImage(image, 0, 0)
  image.close()
  return { width, height, bytes: new Uint8Array(context.getImageData(0, 0, width, height).data.buffer) }
}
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
    const mesh = vintageBox3D(m, position3D, size3D, owner)
    if (m === 'wood') {
      for (let i = 1; i < mesh.uv.length; i += 2) mesh.uv[i] = 0.08 + (mesh.uv[i]! * 1.7) / size3D.y
    }
    meshes.push(mesh)
  }
  box('post', 'wood', at(-2, 1.25, 1.6), at(0.28, 2.5, 0.28))
  box('rail', 'brass', at(0, 1.65, 1.6), at(2, 0.14, 0.16))
  for (const x of [-0.92, 0.92]) box('support' + x, 'iron', at(x, 0.8, 1.6), at(0.11, 1.6, 0.12))
  box('column', 'stone', at(2, 2, 1.6), at(0.58, 4, 0.58))
  for (const x of [-6, -3, 0, 3, 6]) {
    box('pier' + x, 'wood', at(x, 2.5, -6.7), at(0.4, 5, 0.46))
    box('sconce' + x, 'brass', at(x, 2.4, -6.31), at(0.52, 0.8, 0.32))
    box('lamp' + x, 'glow', at(x, 2.4, -6.12), at(0.4, 0.65, 0.1))
    if (x < 6) box('panel' + x, 'iron', at(x + 1.5, 4.4, -6.65), at(2.6, 0.23, 0.38))
  }
  const trees: { id: string; asset: string; position3D: [number, number, number] }[] = await (
    await file('assets.json')
  ).json()
  const crowns: { id: string; on: string; path: string }[] = await (await file('splats.json')).json()
  function draw() {
    trees.forEach(({ id, asset, position3D }, index) =>
      studio.drawModel3D(asset, { position3D: at(...position3D), owner: 2000 + index, fade: opacity(id) }),
    )
    crowns.forEach(({ id, on }, index) =>
      studio.drawModel3D(id, { position3D: at(0, 0, 0), owner: 3000 + index, fade: opacity(on.slice(6)) }),
    )
  }
  const look = vintageLook3D({
    lightField,
    ditherFades: true,
    contactPools: trees.map(({ position3D }) => ({ position3D: at(...position3D), radius: 1.12, strength: 0.82 })),
    textures: { waymark: await waymark() },
    opacity: (owner) => opacity(owners.get(owner) ?? ''),
  })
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
    sun: { sunKey: 'day', direction3D: at(-1, 0.79, 0.61), colour: [1, 0.9, 0.71], strength: 0.62, shadowRadius: 7 },
  })
  const stage = studio.openStage3D({ looks: [look], scene: { meshes } })
  const assets = crowns.map(({ id, path }) => ({
    id,
    path: 'built/courtyard/' + path,
    kind: 'model3D' as const,
    surface: 'splat' as const,
  }))
  const open = (options: Parameters<typeof stage>[0]) =>
    stage({ ...options, manifest: { ...options.manifest, assets: [...options.manifest.assets, ...assets] } })
  const engine = await physics.loadPhysics3D()
  function init() {
    physics.startPhysics3D(engine)
    for (const { id, body3D } of world.bodies) physics.addBody3D(id, body3D, at(0, 0, 0))
    for (const { id, size3D, position3D } of props)
      physics.addBody3D(id, { type: 'fixed', shapes: [{ shape: 'box', size3D, layer: 'props' }] }, position3D)
  }
  const fadeable = world.bodies.filter((item) => item.fadeable).map((item) => item.id)
  return { open, init, fadeable, draw }
}
