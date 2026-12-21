import * as core from '@automataframework/core'
import * as scene from '@automataframework/3d/scene'
import * as studio from '@automataframework/3d'
import { automataBase3D } from '@automataframework/base-3d'
import { vintageLook3D } from '@automataframework/vintage-3d'
import { playInput } from '../../../shell/src/features/play-input/input.ts'
import type { course } from '../../capsule/src/course.ts'

const built = async (name: string) => new Uint8Array(await (await fetch('built/course/' + name)).arrayBuffer())
const read = async (path: string) => (await fetch(path)).blob()
export async function play(source: ReturnType<typeof course>) {
  const { game, aim, position, action } = await source
  const parent = document.querySelector('main')!
  const lightField = studio.readLightField3D(await built('light.bin'))
  const shell = studio.readBuiltScene3D(await built('shell.glb'), { light: lightField })
  const look = vintageLook3D({ lightField })
  look.update({
    sun: {
      sunKey: 'day',
      direction3D: { x: -1, y: 0.79, z: 0.61 },
      colour: [1, 0.9, 0.71],
      strength: 1.05,
      shadowRadius: 7,
    },
  })
  const own = core.createContext()
  const open = studio.openStage3D({ looks: [look], scene: { meshes: shell.meshes } })
  const manifest: core.Manifest = await (await fetch('automata.json')).json()
  manifest.assets = automataBase3D.map((f) => f.asset)
  const stage = await core.provide(own, () => open({ parent, pixelArt: false, read, manifest }))
  const controls: core.Controls = await (await fetch('controls.json')).json()
  controls.actions.push(...scene.controls3D.slice(1))
  const input = playInput(stage, controls, core.defaultBindings(controls))
  input.reader!.inPlay(true)
  onkeydown = (e) => e.key === 'Escape' && document.pointerLockElement && document.exitPointerLock()
  const held = new Set<string>(),
    pressed = new Set<string>()
  for (const button of document.querySelectorAll('button')) {
    button.addEventListener('pointerdown', (e) => {
      button.setPointerCapture(e.pointerId)
      held.add(button.id)
      pressed.add(button.id)
    })
    button.addEventListener('lostpointercapture', () => held.delete(button.id))
    button.addEventListener('click', (e) => {
      if (!e.detail) pressed.add(button.id)
    })
  }
  const speed = { x: 0, y: 0 }
  let yaw = 0,
    pitch = 0
  const update = game.update,
    draw = game.draw
  game.update = (state, inputs) => {
    const turns = scene.lookTurns3D(speed, scene.readLook3D(), scene.cameras3D().look, core.secondsFromTicks(1))
    for (const turn of Object.values(turns)) {
      yaw += (turn.x * Math.PI) / 180
      pitch = core.clamp(pitch + (turn.y * Math.PI) / 180, -0.25, 0.5)
    }
    if (core.wasPressed('recenter')) yaw = pitch = speed.x = speed.y = 0
    aim.height = 1.32 + pitch * 0.55
    return update(state, inputs)
  }
  game.draw = (state) => {
    const { x, y, z } = position()
    const angle = yaw - 0.32
    const position3D = {
      x: core.clamp(x + Math.sin(angle) * 3.5, 0.22, 17.78),
      y: y + 1.52 + pitch * 3,
      z: z + Math.cos(angle) * 3.5,
    }
    studio.camera3D({ position3D, target3D: { x, y: y + 0.9, z }, near: 0.1, far: 35 })
    draw!(state)
  }
  let state = core.provide(own, () => core.newState(game, { players: 1, seed: 7 }))
  let previous = performance.now()
  function live(now: number) {
    previous = Math.max(previous, now - 250)
    for (; previous <= now; previous += 1000 / core.ticksPerSecond) {
      const inputs = input.real()
      inputs[0]!.down = [...new Set([...inputs[0]!.down, ...held, ...pressed])]
      pressed.clear()
      state = core.provide(own, () => core.step(game, state, inputs))
    }
    stage.draw(game, state)
    requestAnimationFrame(live)
  }
  stage.limitPixelRatio(1)
  onresize = () => stage.fit(parent.clientWidth, parent.clientHeight)
  dispatchEvent(new Event('resize'))
  live(previous)
  Object.assign(globalThis, { __automata3D: { read: stage.readTargets3D, yaw: () => yaw, position, action } })
}
