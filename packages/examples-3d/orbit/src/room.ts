import { modernLook3D } from '@automataframework/3d/modern'
import { contactPool3D } from '@automataframework/3d/modern'
import { pose3D } from '@automataframework/3d/scene'
import { lookControls } from '../../pose/src/looks.ts'
import * as core from '@automataframework/core'
import * as studio from '@automataframework/3d'
import { vintageLook3D, vintageBox3D } from '@automataframework/3d/vintage'
import { readBuiltWorld3D } from '@automataframework/worlds'
import * as physics from '@automataframework/physics'
export const at = (x: number, y: number, z: number) => ({ x, y, z })
export type ReadAsset = (path: string) => Promise<Response>
export async function waymark(readAsset: ReadAsset) {
  const image = await createImageBitmap(await (await readAsset('textures/waymark/waymark.vintage.png')).blob())
  const { width, height } = image
  const context = new OffscreenCanvas(width, height).getContext('2d')!
  const read = () => new Uint8Array(context.getImageData(0, 0, width, height).data.buffer)
  context.drawImage(image, 0, 0)
  const textures = { waymark: { width, height, bytes: read() } }
  // Vintage flips the decal in its shader. Modern samples the material in linear colour.
  context.globalCompositeOperation = 'copy'
  context.setTransform(1, 0, 0, -1, 0, height)
  context.drawImage(image, 0, 0)
  image.close()
  const bytes = read().map((channel, index) => (index % 4 === 3 ? channel : 255 * (channel / 255) ** 2.2))
  return { textures, materials: { 'decal-waymark': { texture: { width, height, bytes }, albedo: [1, 1, 1] } } }
}
export async function room(readAsset: ReadAsset, opacity: (id: string) => number) {
  const file = (name: string) => readAsset('built/courtyard/' + name)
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
    if (x < 6) box('panel' + x, 'iron', at(x + 1.5, 4.4, -6.65), at(2.6, 0.23, 0.38))
  }
  const trees: { id: string; asset: string; position3D: [number, number, number] }[] = await (
    await file('assets.json')
  ).json()
  const crowns: { id: string; on: string; path: string }[] = await (await file('splats.json')).json()
  const placements = crowns.map(({ id, on }, index) => {
    const tree = trees.find((item) => on === 'asset:' + item.id)!
    return { id, tree: tree.id, position3D: at(...tree.position3D), owner: 3000 + index }
  })
  function draw(renderer: core.Renderer, simulation: core.SimulationView) {
    const root = simulation.query(pose3D)[0]?.get(pose3D)?.root
    if (root) foot.position3D = at(root[12]!, root[13]!, root[14]!)
    for (const pool of contactPools) studio.drawContactPool3D(renderer, pool)
    trees.forEach(({ id, asset, position3D }, index) =>
      studio.drawModel3D(renderer, asset, { position3D: at(...position3D), owner: 2000 + index, fade: opacity(id) }),
    )
    placements.forEach(({ id, tree, position3D, owner }) =>
      studio.drawModel3D(renderer, id, { position3D, owner, fade: opacity(tree) }),
    )
  }
  const { textures, materials } = await waymark(readAsset)
  const scene = { meshes, opacity: (owner: number) => opacity(owners.get(owner) ?? '') }
  const foot = contactPool3D(at(-3.5, 0, 0))
  const contactPools = [foot, ...trees.map((tree) => contactPool3D(at(...tree.position3D), 1.12, 0.72))]
  const settings = {
    lightField,
    ditherFades: true,
    bark: (owner: number) => owner >= 2000 && owner < 2000 + trees.length,
    textures,
    opacity: scene.opacity,
  }
  const lamps = world.sectors.length > 1 ? [-4, 0, 4].flatMap((x) => [at(x, 3, 1.8), at(x, 3, 4.2)]) : []
  const colour = [1, 0.83, 0.61] as const
  const look = vintageLook3D({
    ...settings,
    pointLights: lamps.map((position3D) => ({ position3D, colour, radius: 6, strength: 1.5 })),
    sun: { sunKey: 'day', direction3D: at(-1, 0.79, 0.61), colour: [1, 0.9, 0.71], strength: 0.62, shadowRadius: 7 },
  })
  const fill = [at(-3.6, 1.65, 0.92), at(4.6, 2.8, 1.8), at(-3.5, 3.5, -5.2)]
  const points = fill.map((position3D) => ({ position3D, colour: [...colour], range: 6, lumens: 5100 }))
  const controls = lookControls()
  const looks = [
    look,
    modernLook3D({ scene: scene, lightField, materials, points, splatSky: 0.18 }),
    studio.plainLook3D(),
  ]
  const assets = crowns.map(({ id, path }) => ({
    id,
    path: 'built/courtyard/' + path,
    kind: 'model3D' as const,
    surface: 'splat' as const,
  }))
  const engine = await physics.loadPhysics3D()
  function init(simulation: core.Simulation) {
    for (const { id, body3D } of world.bodies) physics.addBody3D(simulation, id, body3D, at(0, 0, 0))
    for (const { id, size3D, position3D } of props)
      physics.addBody3D(
        simulation,
        id,
        { type: 'fixed', shapes: [{ shape: 'box', size3D, layer: 'props' }] },
        position3D,
      )
  }
  const fadeable = world.bodies.filter((item) => item.fadeable).map((item) => item.id)
  return { controls, assets, looks, contactPools, physicsModule: physics.physicsModule3D(engine), init, fadeable, draw }
}
