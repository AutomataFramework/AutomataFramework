import * as core from '@automataframework/core'
import * as scene from '@automataframework/3d/scene'
import * as studio from '@automataframework/3d'
import { automataBase3D } from '@automataframework/base-3d'
import { vintageBox3D, vintageLook3D } from '@automataframework/vintage-3d'
import { playInput } from '../../../shell/src/features/play-input/input.ts'
import { readBuiltWorld3D, createWalker3D, walkerFor3D, settleWalker3D } from '../../../worlds/src/index.ts'
import { followRoute2D, requestRoute } from '../../../extensions/src/entries/paths.ts'
const at = (x: number, y: number, z: number) => ({ x, y, z })
const parent = document.querySelector('main')!
const button = document.querySelector('button')!
const file = (name: string) => fetch('built/harbour/' + name)
const { map, blockers, start, reach } = readBuiltWorld3D(
  await (await file('world.json')).json(),
  await (await file('colliders.json')).json(),
)
const actor = createWalker3D(map, start)
let here = start
let tick = 0
function depart() {
  if (actor.walk.goal >= 0) return
  walkerFor3D(actor, map, blockers, 3)
  const goal = here === start ? reach[0]! : start
  if (!requestRoute(map, blockers, actor.walk, map.places.get(here)!, map.places.get(goal)!)) return
  here = goal
  button.disabled = true
  button.textContent = 'Walking to ' + goal + '…'
}
button.addEventListener('click', depart)
const stride: scene.PoseLayer3D = ({ rotations }, rig) => {
  if (actor.walk.goal < 0) return
  for (const [i, joint] of rig.joints.entries()) {
    if (!joint.name.startsWith('upperLeg')) continue
    const angle = Math.sin(actor.position3D.x * 4) * (joint.name.endsWith('Left') ? 0.24 : -0.24)
    const { x, y, z, w } = joint.rotation3D,
      c = Math.cos(angle),
      s = Math.sin(angle)
    rotations.splice(i * 4, 4, c * x + s * w, c * y - s * z, c * z + s * y, c * w - s * x)
  }
}
const read = async (path: string) => (await fetch(path)).blob()
const built = async (name: string) => new Uint8Array(await (await file(name)).arrayBuffer())
const lightField = studio.readLightField3D(await built('light.bin'))
const anatomy = await built('anatomy.glb')
const shell = studio.readBuiltScene3D(await built('shell.glb'), { light: lightField, anatomy })
type Fixture = [Parameters<typeof vintageBox3D>[0], number, number, number, number, number, number]
const boxes: Fixture[] = await (await fetch('content/fixtures.json')).json()
const fixtures = boxes.map(([m, x, y, z, w, h, d], i) => vintageBox3D(m, at(x, y, z), at(w, h, d), 1000 + i))
const look = vintageLook3D({ lightField, time: () => core.secondsFromTicks(tick) })
look.update({
  sun: { sunKey: 'day', direction3D: at(-1, 0.79, 0.61), colour: [1, 0.9, 0.71], strength: 1.05, shadowRadius: 7 },
})
const own = core.createContext()
const open = studio.openStage3D({ looks: [look], scene: { meshes: [...shell.meshes, ...fixtures] } })
const manifest: core.Manifest = await (await fetch('automata.json')).json()
manifest.assets = automataBase3D.map((f) => f.asset)
const stage = await core.provide(own, () => open({ parent, pixelArt: false, read, manifest }))
const controls: core.Controls = await (await fetch('controls.json')).json()
controls.actions.push(...scene.controls3D.slice(1))
const input = playInput(stage, controls, core.defaultBindings(controls))
input.reader!.inPlay(true)
onkeydown = (e) => e.key === 'Escape' && document.pointerLockElement && document.exitPointerLock()
const lookSpeed = { x: 0, y: 0 }
let yaw = 0,
  pitch = 0
const id = 'automata-boy'
const game: core.Game<number> = {
  init(_, world) {
    scene.spawnFigure3D(world, id, { position3D: actor.position3D })
    return 0
  },
  update(state) {
    tick++
    if (core.wasPressed('walk')) depart()
    if (actor.walk.goal >= 0) {
      const { walk, position2D, speed } = walkerFor3D(actor, map, blockers, 3)
      followRoute2D(map, blockers, walk, position2D, speed)
      settleWalker3D(actor, map)
      if (actor.walk.goal < 0) {
        button.disabled = false
        button.textContent = 'Walk to ' + (here === start ? reach[0] : start)
      }
    }
    const turns = scene.lookTurns3D(lookSpeed, scene.readLook3D(), scene.cameras3D().look, core.secondsFromTicks(1))
    for (const turn of Object.values(turns)) {
      yaw += (turn.x * Math.PI) / 180
      pitch = core.clamp(pitch + (turn.y * Math.PI) / 180, -0.32, 0.47)
    }
    if (core.wasPressed('recenter')) yaw = pitch = lookSpeed.x = lookSpeed.y = 0
    const entity = [...state.world.query(scene.pose3D)][0]!
    const angle = Math.atan2(actor.facing3D.x, actor.facing3D.z) / 2
    scene.placeFigure3D(entity, {
      position3D: actor.position3D,
      rotation3D: { x: 0, y: Math.sin(angle), z: 0, w: Math.cos(angle) },
    })
    scene.stepFigures3D(state.world, () => [stride])
    return state
  },
  draw({ world }) {
    const { x, y, z } = actor.position3D
    const position3D = at(x + Math.sin(yaw) * 3.6, y + 1.48 + pitch * 3, z + Math.cos(yaw) * 3.6)
    studio.camera3D({ position3D, target3D: at(x, y + 0.95, z), near: 0.1, far: 35 })
    studio.drawFigure3D(id, [...world.query(scene.pose3D)][0]!.get(scene.pose3D)!, { owner: 60001 })
  },
}
let state = core.provide(own, () => core.newState(game, { players: 1, seed: 7 }))
let previous = performance.now()
function live(now: number) {
  previous = Math.max(previous, now - 250)
  for (; previous <= now; previous += 1000 / core.ticksPerSecond)
    state = core.provide(own, () => core.step(game, state, input.real()))
  stage.draw(game, state)
  requestAnimationFrame(live)
}
stage.limitPixelRatio(1)
onresize = () => stage.fit(parent.clientWidth, parent.clientHeight)
dispatchEvent(new Event('resize'))
live(previous)
const targets = stage.readTargets3D
Object.assign(globalThis, { __automata3D: { read: targets, yaw: () => yaw, position: () => actor.position3D } })
