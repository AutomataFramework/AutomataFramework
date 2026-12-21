import * as studio from '@automataframework/3d'
import * as physics from '@automataframework/physics'
import { vintageLook3D } from '@automataframework/vintage-3d'
import { startGame } from '@automataframework/shell'
import { at, cargo, simulation } from './game.ts'
const read = async (name: string) => fetch('built/room/' + name)
const bytes = async (name: string) => new Uint8Array(await (await read(name)).arrayBuffer())
const lightField = studio.readLightField3D(await bytes('light.bin'))
const scene = studio.readBuiltScene3D(await bytes('shell.glb'), { light: lightField })
const lamp = { position3D: at(4, 4.6, 6), radius: 8, colour: [1, 0.84, 0.65] as const, strength: 2.4 }
const contactPools = Array.from({ length: 4 }, (_, index) => ({
  position3D: at(...cargo(index).position3D),
  radius: 0.78,
  strength: 0.72,
}))
const look = vintageLook3D({ lightField, pointLights: [lamp], ambientStrength: 1.45, contactPools })
let memory: () => number
const activate = look.open
look.open = (backend, ...args) => {
  memory = () => backend.gpuBytes()
  activate(backend, ...args)
}
const open = studio.openStage3D({ scene, looks: [look] })
let stage: Awaited<ReturnType<typeof open>>
const game = simulation(await physics.loadPhysics3D(), (await (await read('colliders.json')).json()).bodies)
game.draw = ({ game: { bodies, yaw, pitch } }) => {
  const aspect = stage.canvas.width / stage.canvas.height
  const radius = aspect > 2.5 ? 10.6 : aspect < 1 ? Math.max(6.25, 4.25 / aspect) : 8.4
  studio.camera3D({
    fieldOfView: 43,
    position3D: at(6 + radius * Math.sin(yaw), 4.8 + pitch * 6, 3 + radius * Math.cos(yaw)),
    target3D: at(6, aspect > 2.5 ? 2.85 : aspect < 1 ? 1.9 : 2.45, 3),
  })
  for (let i = 0; i < bodies; i++) {
    const id = 'load' + i
    studio.drawModel3D(cargo(i).asset, {
      position3D: physics.bodyPosition3D(id),
      rotation3D: physics.bodyRotation3D(id),
      owner: 60001 + i,
    })
  }
}
startGame(game, {
  stage: async (options) => {
    stage = await open({ ...options, manifest: { ...options.manifest, look3D: 'vintage' } })
    Object.assign(globalThis, {
      __automata3D: {
        read: stage.readTargets3D,
        renderer: stage.rendererName3D,
        memory,
        release: stage.release,
      },
    })
    return stage
  },
})
