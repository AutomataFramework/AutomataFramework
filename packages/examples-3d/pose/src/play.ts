import { degreesPerRadian, shotAtHeight, startTurntable, turnView } from '../../shared/src/turntable.ts'
import { modernLook } from '@automataframework/3d/modern'
import { lookControls } from './looks.ts'
import { cloth } from '@automataframework/cloth'
import { galleryTools, shortLandscape } from '../../camera/src/stage.ts'
import * as core from '@automataframework/core'
import * as scene from '@automataframework/3d/scene'
import * as studio from '@automataframework/3d'
import { vintageLook } from '@automataframework/3d/vintage'
import type { course } from '../../capsule/src/course.ts'

const wind = (tick: number) => 12 * Math.sin(tick * 0.07)
export async function play(readAsset: Parameters<typeof course>[0], source: ReturnType<typeof course>) {
  const built = async (name: string) => new Uint8Array(await (await readAsset('built/course/' + name)).arrayBuffer())
  const { game, aim, orbit, position, action, contact } = await source
  const lightField = studio.readLightField(await built('light.bin'))
  const shell = studio.readBuiltScene(await built('shell.glb'), { light: lightField })
  const motion = cloth({ wind })
  const direction3D = { x: -1, y: 0.79, z: 0.61 }
  const look = vintageLook({
    lightField,
    sun: { sunKey: 'day', direction3D, colour: [1, 0.9, 0.71], strength: 1.05, shadowRadius: 7 },
  })
  const controls = lookControls()
  const looks = [look, modernLook({ scene: { meshes: shell.meshes }, lightField }), studio.plainLook()]
  const framing = {
    target3D: position(),
    distance: 3.5,
    pitchLow: -0.25 * degreesPerRadian,
    pitchHigh: 0.5 * degreesPerRadian,
  }
  let orbitYaw = 0
  let camera = startTurntable(framing)
  const init = game.start!
  game.start = (start, simulation) => {
    orbitYaw = 0
    camera = startTurntable(framing)
    aim.height = 1.32
    motion.reset()
    return init(start, simulation)
  }
  game.systems!.onTick = [
    (simulation) => {
      controls.toggle(simulation)
      if (orbit) return
      turnView(scene.readLook(simulation), camera, framing)
      if (core.wasPressed(simulation, 'recenter')) camera = startTurntable(framing)
      aim.height = 1.32 + (camera.pitch / degreesPerRadian) * 0.85
    },
    ...(game.systems!.onTick ?? []),
  ]
  game.systems!.onPrepare = [
    (simulation, renderer) => {
      studio.drawContactPool(renderer, { position3D: contact(), radius: 0.44, strength: 0.78 })
      if (orbit) {
        const follow = simulation.game.camera!
        orbitYaw = follow.yaw
        studio.camera(renderer, { ...scene.orbitShot(follow, orbit), near: 0.1, far: 35 })
        return
      }
      const { x, y, z } = position()
      const yaw = camera.yaw - (action() === 'reach' && aim.forward ? 1.05 : -0.32) * degreesPerRadian
      const waving = action() === 'wave'
      const height = waving ? 1.35 : 0.9
      const eye = Math.max(y + 0.25, y + (waving ? height : 1.52) - (camera.pitch / degreesPerRadian) * 3)
      const waveShift = innerWidth < 360 && navigator.maxTouchPoints ? 0.46 : shortLandscape() ? 0.1 : -0.14
      const shift = waving ? waveShift : shortLandscape() ? 0.92 : 0
      const shot = shotAtHeight(yaw, eye, {
        distance: waving ? 2.15 : framing.distance,
        target3D: { x, y: y + height, z },
        offsetAcross: shift,
      })
      shot.position3D.x = core.clamp(shot.position3D.x, 0.22, 17.78)
      studio.camera(renderer, { ...shot, near: 0.1, far: 35 })
    },
    ...(game.systems!.onPrepare ?? []),
  ]
  return {
    ...game,
    modules: [
      ...(game.modules ?? []),
      motion,
      studio.module3D({ scene: 'stage', looks }),
      galleryTools({ yaw: () => (orbit ? orbitYaw : camera.yaw / degreesPerRadian), position, action }, (view) => {
        controls.connect(view)
      }),
    ],
  }
}
