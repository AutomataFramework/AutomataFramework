import { defineGame } from '@automataframework/core'
import { camera, module3D, readBuiltScene, readLightField } from '@automataframework/3d'
import { createLook, modern, vintage } from '@automataframework/3d/look'
import { readAsset, startGame } from '@automataframework/shell'
import { pointLight } from '../../shared/src/room.ts'
import { galleryTools, stagePlace3D } from '../../camera/src/stage.ts'
import { lookControls } from '../../pose/src/looks.ts'

async function built(file: string) {
  return new Uint8Array(await (await readAsset('built/' + file)).arrayBuffer())
}

async function start() {
  const query = new URLSearchParams(location.search)
  const off = query.get('cull') === 'off'
  const lightField = readLightField(await built(off ? 'unculled.bin' : 'inlay/light.bin'))
  const scene = readBuiltScene(await built(off ? 'unculled.glb' : 'inlay/shell.glb'), { light: lightField })
  // The inlay occupies a shallow recess. Its exposed face points into the room, away from its own sector.
  for (const mesh of scene.meshes) {
    if (mesh.material !== 'brass' || mesh.normals[2] !== -1) continue
    for (let index = 2; index < mesh.normals.length; index += 3) mesh.normals[index] = 1
  }
  const lamps = [pointLight({ x: 2.8, y: 2.6, z: 2.2 }, 'none', 850, 4, [1, 0.82, 0.64])]
  const lighting = { scene, lightField, lamps }
  const looks = [createLook(modern, lighting), createLook(vintage, lighting)]
  const controls = lookControls()
  let stop: number | undefined
  const view = {
    moveTo(x: number) {
      stop = x
    },
  }
  const game = defineGame({
    modules: [module3D({ scene: 'stage', looks }), galleryTools(view, controls.connect)],
    start: () => ({}),
    systems: {
      onTick: [
        (simulation) => {
          controls.toggle(simulation)
        },
      ],
      onPrepare: [
        (simulation, renderer) => {
          const origin = stagePlace3D(simulation, 'viewpoint')
          const sweep = Math.abs((simulation.state.tick % 480) - 240) / 60 - 2
          camera(renderer, {
            position3D: { ...origin, x: origin.x + (stop ?? sweep) },
            target3D: { x: 3.5, y: 1.75, z: 0 },
            fieldOfView: 46,
          })
        },
      ],
    },
  })
  startGame(game)
}

await start()
