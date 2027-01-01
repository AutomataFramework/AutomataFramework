import { defineGame } from '@automataframework/core'
import { camera, module3D, readBuiltScene, readLightField } from '@automataframework/3d'
import { createLook, modern, vintage } from '@automataframework/3d/look'
import { readAsset, startGame } from '@automataframework/shell'
import { pointLight } from '../../shared/src/room.ts'
import { galleryTools, stagePlace3D } from '../../camera/src/stage.ts'
import { lookControls } from '../../pose/src/looks.ts'

async function built(file: string) {
  return new Uint8Array(await (await readAsset('built/cove/' + file)).arrayBuffer())
}

async function start() {
  const query = new URLSearchParams(location.search)
  const lightField = readLightField(await built('light.bin'))
  if (query.get('corners') === 'off') delete lightField.cornerOcclusion
  const scene = readBuiltScene(await built('shell.glb'), { light: lightField })
  const lamps = [pointLight({ x: 3.45, y: 2.6, z: 1.65 }, 'none', 850, 3.2, [1, 0.59, 0.27])]
  const sun = { direction3D: { x: 0, y: 1, z: 0.25 }, colour: [1, 1, 1] as const, strength: 0 }
  const lighting = { scene, lightField, lamps, sun }
  const looks = [createLook(modern, lighting), createLook(vintage, lighting)]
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
            target3D: { x: 2.65, y: 1.14, z: 0.5 },
            fieldOfView: 46,
          })
        },
      ],
    },
  })
  startGame(game)
}

await start()
