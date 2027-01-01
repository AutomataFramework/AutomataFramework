import { defineGame } from '@automataframework/core'
import { camera, module3D, readBuiltScene, readLightField } from '@automataframework/3d'
import { createLook, modern, regionLightmaps, vintage } from '@automataframework/3d/look'
import { readAsset, startGame } from '@automataframework/shell'
import { pointLight } from '../../shared/src/room.ts'
import { galleryTools, stagePlace3D } from '../../camera/src/stage.ts'
import { lookControls } from '../../pose/src/looks.ts'

async function built(file: string) {
  return new Uint8Array(await (await readAsset('built/gallery/' + file)).arrayBuffer())
}

async function start() {
  const query = new URLSearchParams(location.search)
  const lightField = readLightField(await built(query.get('tint') === 'off' ? 'opaque.bin' : 'light.bin'))
  const scene = readBuiltScene(await built('shell.glb'), { light: lightField, anatomy: await built('anatomy.glb') })
  const bakedMeshes = await regionLightmaps(lightField, scene.meshes)
  const filter = query.get('filter')
  const perPixel = filter === 'bilinear' || filter === 'bicubic'
  // Keep the original vertex-lit gallery when the URL requests no filter.
  if (!perPixel)
    for (const [mesh, atlas] of bakedMeshes) {
      const light = new Uint8Array(mesh.positions.length)
      for (let index = 0; index < mesh.sky.length; index++) {
        const x = Math.floor(mesh.lightmapUV[2 * index]! * 2048)
        const y = Math.floor(mesh.lightmapUV[2 * index + 1]! * 2048)
        const offset = 4 * (y * atlas.width + x)
        const multiplier = (8 * atlas.bytes[offset + 3]!) / (255 * 255)
        for (let channel = 0; channel < 3; channel++)
          light[3 * index + channel] = Math.min(255, Math.round(44 + 64 * multiplier * atlas.bytes[offset + channel]!))
      }
      mesh.paintedLight = light
    }
  const glass = await (await readAsset('content/glass.json')).json()
  const enamel = await (await readAsset('content/enamel.json')).json()
  scene.surfaces = { materials: { glass, enamel }, pictures: {} }
  const lamps = [pointLight({ x: 4, y: 3.3, z: 3.6 }, 'none', 1500, 8, [1, 0.8, 0.5])]
  const sun = { direction3D: { x: 0, y: 1, z: 0.25 }, colour: [1, 1, 1] as const, strength: 0.45, lux: 39000 }
  const lighting = { scene, lightField, bakedMeshes, lamps, sun }
  function filtered(preset: typeof modern) {
    if (filter !== 'bilinear' && filter !== 'bicubic') return preset
    const passes = { ...preset.passes }
    for (const tier of ['medium', 'high', 'ultra'] as const) passes[tier] = { ...passes[tier], lightmapFilter: filter }
    return { ...preset, passes }
  }
  const looks = [
    createLook(filtered(modern), lighting),
    createLook(
      { ...filtered(vintage), lighting: 'painted', painted: { vertexLamps: false } },
      { ...lighting, lamps: [] },
    ),
  ]
  const controls = lookControls()
  const game = defineGame({
    modules: [module3D({ scene: 'stage', looks }), galleryTools({}, controls.connect)],
    start: () => ({}),
    systems: {
      onTick: [
        (simulation) => {
          controls.toggle(simulation)
        },
      ],
      onPrepare: [
        (simulation, renderer) => {
          camera(renderer, {
            position3D: stagePlace3D(simulation, 'viewpoint'),
            target3D: { x: 3.1, y: 0.8, z: 1.4 },
            fieldOfView: 57,
          })
        },
      ],
    },
  })
  startGame(game)
}

await start()
