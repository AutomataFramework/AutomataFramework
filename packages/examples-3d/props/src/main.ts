import * as core from '@automataframework/core'
import * as scene from '@automataframework/3d/scene'
import * as studio from '@automataframework/3d'
import { automataBase3D } from '@automataframework/base-3d'
import { vintageBox3D, vintageLook3D } from '@automataframework/vintage-3d'
import { playInput } from '../../../shell/src/features/play-input/input.ts'
const at = (x: number, y: number, z: number) => ({ x, y, z })
const parent = document.querySelector('main')!
const buttons = [...document.querySelectorAll('button')]
const feet = [at(3, 0, 3.58), at(4.45, 0, 3.82)]
const {
  collision: {
    size: [width, height, depth],
  },
} = await (await fetch('built/public/models/quay/manifest.json')).json()
let visible = false
const read = async (path: string) => (await fetch(path)).blob()
const built = async (name: string) => new Uint8Array(await (await read('built/courtyard/' + name)).arrayBuffer())
const lightField = studio.readLightField3D(await built('light.bin'))
const shell = studio.readBuiltScene3D(await built('shell.glb'), { light: lightField })
type Fixture = [Parameters<typeof vintageBox3D>[0], number, number, number, number, number, number]
const boxes: Fixture[] = await (await fetch('content/fixtures.json')).json()
const fixtures = boxes.map(([m, x, y, z, w, h, d], i) => vintageBox3D(m, at(x, y, z), at(w, h, d), 1000 + i))
let tick = 0,
  dirty = true
const look = vintageLook3D({
  lightField,
  time: () => core.secondsFromTicks(tick),
  lessMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
  contactPools: feet.map((position3D, index) => ({ position3D, radius: index === 1 ? 0.72 : 0.58, strength: 0.67 })),
})
const own = core.createContext()
const open = studio.openStage3D({ looks: [look], scene: { meshes: [...shell.meshes, ...fixtures] } })
const manifest: core.Manifest = await (await fetch('automata.json')).json()
manifest.assets = [
  ...automataBase3D.map((f) => f.asset),
  { kind: 'model3D', id: 'quay', path: 'built/public/models/quay/model.glb', surface: 'mesh' },
]
const stage = await core.provide(own, () => open({ parent, pixelArt: false, read, manifest }))
const controls: core.Controls = await (await fetch('controls.json')).json()
controls.actions.push(...scene.controls3D.slice(1))
const input = playInput(stage, controls, core.defaultBindings(controls))
input.reader!.inPlay(true)
onkeydown = (e) => e.key === 'Escape' && document.pointerLockElement && document.exitPointerLock()
const settings = scene.cameras3D().look
const speed = { x: 0, y: 0 }
let yaw = 0,
  pitch = 0
function select(index: number) {
  dirty = true
  if (index === 1) yaw = pitch = speed.x = speed.y = 0
  else visible = !visible
  buttons[0]!.ariaPressed = String(visible)
  buttons[0]!.textContent = visible ? 'Hide collision (A)' : 'Show collision (A)'
}
function outline() {
  for (let axis = 0; axis < 3; axis++)
    for (const a of [-1, 1])
      for (const b of [-1, 1]) {
        const size = [width, height, depth]
        const offset = size.map((length, i) => (i === axis ? 0 : (length * (i === (axis + 1) % 3 ? a : b)) / 2))
        const edge = size.map((length, i) => (i === axis ? length + 0.025 : 0.025))
        studio.drawBox3D({
          position3D: at(4.45 + offset[0]!, height / 2 + offset[1]!, 3.82 + offset[2]!),
          scale3D: at(edge[0]!, edge[1]!, edge[2]!),
          color: '#48ffdc',
          owner: 60003,
        })
      }
}
buttons.forEach((button, i) => button.addEventListener('click', () => select(i)))

const game: core.Game<number> = {
  init(_, world) {
    scene.spawnFigure3D(world, automataBase3D[0]!.id, { position3D: feet[0]! })
    scene.stepFigures3D(world)
    return 0
  },
  update(state) {
    if (core.wasPressed('collision')) select(0)
    const turns = scene.lookTurns3D(speed, scene.readLook3D(), settings, core.secondsFromTicks(1))
    for (const turn of Object.values(turns)) {
      if (turn.x || turn.y) dirty = true
      yaw += (turn.x * Math.PI) / 180
      pitch = core.clamp(pitch + (turn.y * Math.PI) / 180, -0.32, 0.47)
    }
    if (core.wasPressed('recenter')) select(1)
    return state
  },
  draw({ world }) {
    const angle = yaw + 0.29
    const position3D = at(4 + Math.sin(angle) * 3.43, 1.58 + 3 * pitch, 3.7 + Math.cos(angle) * 3.43)
    studio.camera3D({ position3D, target3D: at(4, 0.82, 3.7), near: 0.1, far: 35 })
    studio.drawFigure3D(automataBase3D[0]!.id, [...world.query(scene.pose3D)][0]!.get(scene.pose3D)!, { owner: 60001 })
    studio.drawModel3D('quay', { position3D: feet[1]!, owner: 60002 })
    if (visible) outline()
  },
}
let state = core.provide(own, () => core.newState(game, { players: 1, seed: 7 }))
function live() {
  tick++
  state = core.provide(own, () => core.step(game, state, input.real()))
  if (dirty) stage.draw(game, state)
  dirty = false
  requestAnimationFrame(live)
}
stage.limitPixelRatio(2)
function resize() {
  dirty = true
  stage.fit(parent.clientWidth, parent.clientHeight)
}
onresize = resize
resize()
live()
Object.assign(globalThis, {
  __automata3D: { read: stage.readTargets3D, yaw: () => yaw, rendererName3D: stage.rendererName3D },
})
