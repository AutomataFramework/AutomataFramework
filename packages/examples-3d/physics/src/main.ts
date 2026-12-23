import { set } from '@automataframework/core'
import { bothLooks } from '../../pose/src/looks.ts'
import * as studio from '@automataframework/3d'
import * as physics from '@automataframework/physics'
import { vintageLook3D } from '@automataframework/vintage-3d'
import { startGame } from '@automataframework/shell'
import { at, physicsGame } from './game.ts'
const file = async (name: string) => fetch('built/room/' + name)
const bytes = async (name: string) => new Uint8Array(await (await file(name)).arrayBuffer())
const lightField = studio.readLightField3D(await bytes('light.bin'))
const scene = studio.readBuiltScene3D(await bytes('shell.glb'), { light: lightField })
const lamp = { position3D: at(4, 4.6, 6), radius: 8, colour: [1, 0.84, 0.65] as const, strength: 2.4 }
const assets: Parameters<typeof physicsGame>[2] = await (await file('assets.json')).json()
const bench = [4, 5, 6, 7, 8].map((x) => ({ position3D: at(x, 0, 3), radius: 1.1, strength: 0.64 }))
const contactPools = [...bench]
const look = vintageLook3D({ lightField, pointLights: [lamp], ambientStrength: 1.45, contactPools })
const open = bothLooks(look, scene, { lightField })
let stage: Awaited<ReturnType<typeof open>>
const game = physicsGame(await physics.loadPhysics3D(), (await (await file('colliders.json')).json()).bodies, assets)
game.systems!.onTick = [
  (simulation) => {
    open.toggle(simulation)
  },
  ...(game.systems!.onTick ?? []),
]
game.systems!.draw = [
  set('physics', [
    ({ game: { bodies, yaw, pitch } }) => {
      const aspect = stage.canvas.width / stage.canvas.height
      const radius = aspect > 2.5 ? 10.6 : aspect < 1 ? Math.max(6.25, 4.25 / aspect) : 8.4
      studio.camera3D({
        fieldOfView: 43,
        position3D: at(6 - radius * Math.sin(yaw), 4.8 - pitch * 6, 3 + radius * Math.cos(yaw)),
        target3D: at(6, aspect > 2.5 ? 2.85 : aspect < 1 ? 1.9 : 2.45, 3),
      })
      contactPools.length = bench.length
      for (let i = 0; i < bodies; i++) {
        const id = 'load' + i
        const position3D = physics.bodyPosition3D(id)
        contactPools.push({ position3D, radius: 1.05, strength: 0.82 })
        studio.drawModel3D(assets[i % assets.length]!.asset, {
          position3D,
          rotation3D: physics.bodyRotation3D(id),
          owner: 60001 + i,
        })
      }
    },
  ]),
]
startGame(game, {
  stage: async (options) => {
    stage = await open({ ...options, manifest: { ...options.manifest, look3D: 'vintage' } })
    const { readTargets3D: read, rendererName3D: renderer, release, gpuBytes3D: memory } = stage
    stage.hudValues = () => ({ status: 'bodyCount' })
    Object.assign(globalThis, { __automata3D: { read, renderer, memory, release, stage } })
    return stage
  },
})
