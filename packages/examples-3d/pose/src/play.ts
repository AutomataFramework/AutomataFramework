import { modernLook3D } from '@automataframework/3d/modern'
import { lookControls } from './looks.ts'
import { clothDraw3D } from '@automataframework/characters-3d/draw'
import { galleryTools, shortLandscape } from '../../camera/src/stage.ts'
import * as core from '@automataframework/core'
import * as scene from '@automataframework/3d/scene'
import * as studio from '@automataframework/3d'
import { vintageLook3D } from '@automataframework/3d/vintage'
import type { course } from '../../capsule/src/course.ts'

const wind = (tick: number) => 12 * Math.sin(tick * 0.07)
export async function play(readAsset: Parameters<typeof course>[0], source: ReturnType<typeof course>) {
  const built = async (name: string) => new Uint8Array(await (await readAsset('built/course/' + name)).arrayBuffer())
  const { game, aim, position, action, contact } = await source
  const lightField = studio.readLightField3D(await built('light.bin'))
  const shell = studio.readBuiltScene3D(await built('shell.glb'), { light: lightField })
  let tick = 0
  const motion = clothDraw3D(() => tick, wind)
  const direction3D = { x: -1, y: 0.79, z: 0.61 }
  const look = vintageLook3D({
    lightField,
    cloth: motion.cloth,
    sun: { sunKey: 'day', direction3D, colour: [1, 0.9, 0.71], strength: 1.05, shadowRadius: 7 },
  })
  const controls = lookControls()
  const looks = [
    look,
    modernLook3D({ scene: { meshes: shell.meshes }, lightField, cloth: motion.cloth }),
    studio.plainLook3D(),
  ]
  const speed = { x: 0, y: 0 }
  let yaw = 0,
    pitch = 0
  const init = game.start!
  game.start = (start, simulation) => {
    yaw = pitch = speed.x = speed.y = 0
    aim.height = 1.32
    motion.reset()
    return init(start, simulation)
  }
  game.systems!.onTick = [
    (simulation) => {
      controls.toggle(simulation)
      const turns = scene.lookTurns3D(
        speed,
        scene.readLook3D(simulation),
        scene.cameras3D().look,
        core.secondsFromTicks(1),
      )
      for (const turn of Object.values(turns)) {
        yaw += (turn.x * Math.PI) / 180
        pitch = core.clamp(pitch + (turn.y * Math.PI) / 180, -0.25, 0.5)
      }
      if (core.wasPressed(simulation, 'recenter')) yaw = pitch = speed.x = speed.y = 0
      aim.height = 1.32 + pitch * 0.85
    },
    ...(game.systems!.onTick ?? []),
  ]
  game.systems!.onPrepare = [
    ({ state }, renderer) => {
      tick = core.gameTick(state)
      const { x, y, z } = position()
      studio.drawContactPool3D(renderer, { position3D: contact(), radius: 0.44, strength: 0.78 })
      const angle = -yaw + (action() === 'reach' && aim.forward ? 1.05 : -0.32)
      const waving = action() === 'wave'
      const distance = waving ? 2.15 : 3.5
      const height = waving ? 1.35 : 0.9
      const position3D = {
        x: core.clamp(x + Math.sin(angle) * distance, 0.22, 17.78),
        y: Math.max(y + 0.25, y + (waving ? height : 1.52) - pitch * 3),
        z: z + Math.cos(angle) * distance,
      }
      const waveShift = innerWidth < 360 && navigator.maxTouchPoints ? 0.46 : shortLandscape() ? 0.1 : -0.14
      const shift = waving ? waveShift : shortLandscape() ? 0.92 : 0
      studio.camera3D(renderer, {
        position3D,
        target3D: { x: x + shift * Math.cos(angle), y: y + height, z: z - shift * Math.sin(angle) },
        near: 0.1,
        far: 35,
      })
    },
    ...(game.systems!.onPrepare ?? []),
  ]
  return {
    ...game,
    modules: [
      ...(game.modules ?? []),
      studio.module3D({ scene: 'stage', looks }),
      galleryTools({ yaw: () => yaw, position, action }, (view) => {
        controls.connect(view)
      }),
    ],
  }
}
