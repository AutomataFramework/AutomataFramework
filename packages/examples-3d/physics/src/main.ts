import { degreesPerRadian, shotAtHeight } from '../../shared/src/turntable.ts'
import { pointLight } from '../../shared/src/room.ts'
import { readAsset } from '@automataframework/shell'
import { modernLook } from '@automataframework/3d/modern'
import { stagePlace3D, galleryTools } from '../../camera/src/stage.ts'
import { lookControls } from '../../pose/src/looks.ts'
import * as studio from '@automataframework/3d'
import * as physics from '@automataframework/physics'
import { vintageLook } from '@automataframework/3d/vintage'
import { startGame } from '@automataframework/shell'
import { at, framing, physicsGame } from './game.ts'

const file = async (name: string) => readAsset('built/room/' + name)

async function start() {
  const bytes = async (name: string) => new Uint8Array(await (await file(name)).arrayBuffer())
  const lightField = studio.readLightField(await bytes('light.bin'))
  const scene = studio.readBuiltScene(await bytes('shell.glb'), { light: lightField })
  const lamp = { ...pointLight(at(4, 4.6, 6), 'none', 2400, 8, [1, 0.84, 0.65]) }
  const assets: Parameters<typeof physicsGame>[2] = await (await file('assets.json')).json()
  const bench = [4, 5, 6, 7, 8].map((x) => ({ position3D: at(x, 0, 3), radius: 1.1, strength: 0.64 }))
  const look = vintageLook({ lightField, pointLights: [lamp], contactPools: bench })
  const controls = lookControls()
  let stage: studio.Stage3D
  const game = physicsGame(await physics.loadPhysics3D(), (await (await file('colliders.json')).json()).bodies, assets)
  game.systems!.onTick = [
    (simulation) => {
      controls.toggle(simulation)
    },
    ...(game.systems!.onTick ?? []),
  ]
  game.systems!.onPrepare = [
    (simulation, renderer) => {
      lamp.position3D = stagePlace3D(simulation, 'lamp')
      const { bodies, yaw, pitch } = simulation.game
      const aspect = stage.canvas.width / stage.canvas.height
      const distance = aspect > 2.5 ? 10.6 : aspect < 1 ? Math.max(6.25, 4.25 / aspect) : framing.distance
      const target3D = at(6, aspect > 2.5 ? 2.85 : aspect < 1 ? 1.9 : framing.target3D.y, 3)
      studio.camera(
        renderer,
        shotAtHeight(yaw, 4.8 - (pitch / degreesPerRadian) * 6, { ...framing, distance, target3D }),
      )
      for (let i = 0; i < bodies; i++) {
        const id = 'load' + i
        const position3D = physics.bodyPosition3D(simulation, id)
        studio.drawContactPool(renderer, { position3D, radius: 1.05, strength: 0.82 })
        studio.drawModel(renderer, assets[i % assets.length]!.asset, {
          position3D,
          rotation3D: physics.bodyRotation3D(simulation, id),
          owner: 60001 + i,
        })
      }
    },
  ]
  const tools = {}
  startGame({
    ...game,
    modules: [
      ...(game.modules ?? []),
      studio.module3D({
        scene: 'stage',
        looks: [look, modernLook({ scene: scene, lightField }), studio.plainLook()],
        look: 'vintage',
      }),
      galleryTools(tools, (view) => {
        stage = view
        controls.connect(stage)

        const { readTargets3D: read, rendererName3D: renderer, release, gpuBytes3D: memory } = stage
        stage.hudValues = () => ({ status: 'bodyCount' })
        Object.assign(tools, { read, renderer, memory, release, stage })
      }),
    ],
  })
}

await start()
