import * as core from '@automataframework/core'
import * as scene from '@automataframework/3d/scene'
import * as studio from '@automataframework/3d'
import { automataBase3D } from '@automataframework/base-3d'
import { vintageLook3D } from '@automataframework/vintage-3d'
import { playInput } from '../../../shell/src/features/play-input/input.ts'
const at = (x: number, y: number, z: number) => ({ x, y, z })
const parent = document.querySelector('main')!
const buttons = [...document.querySelectorAll('button')]
const query = new URLSearchParams(location.search)
const skies = ['day', 'dusk', 'night', 'rain', 'fog'] as const
const found = skies.findIndex((name) => name === query.get('atmosphere'))
let sky = Math.max(0, found)
const flags = ['', 'palette', 'edges', 'crt', 'surface'].map(
  (key, i) => query.get(key) === ['', 'resurrect64', '1', '1', 'splat'][i],
)
const feet = [at(3.4, 0, 3.58), at(4.58, 0, 3.82)]
const read = async (path: string) => (await fetch(path)).blob()
const built = async (name: string) => new Uint8Array(await (await read('built/courtyard/' + name)).arrayBuffer())
const lightField = studio.readLightField3D(await built('light.bin'))
const courtyard = studio.readBuiltScene3D(await built('shell.glb'), { light: lightField })
let tick = 0,
  dirty = true
const look = vintageLook3D({
  lightField,
  time: () => core.secondsFromTicks(tick),
  lessMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
  contactPools: feet.map((position3D) => ({ position3D, radius: 0.58, strength: 0.67 })),
})
const own = core.createContext()
const open = studio.openStage3D({ looks: [look], scene: courtyard })
const manifest: core.Manifest = await (await fetch('automata.json')).json()
manifest.assets = automataBase3D.map((f) => f.asset)
const stage = await core.provide(own, () => open({ parent, pixelArt: false, read, manifest }))
const controls: core.Controls = await (await fetch('controls.json')).json()
controls.actions.push(...scene.controls3D.slice(1))
const input = playInput(stage, controls, core.defaultBindings(controls))
input.reader!.inPlay(true)
onkeydown = (e) => {
  if (e.key === 'Escape' && document.pointerLockElement) document.exitPointerLock()
}
const speed = { x: 0, y: 0 },
  settings = scene.cameras3D().look
let yaw = 0,
  pitch = 0
function select(index: number) {
  dirty = true
  if (index === 0) sky = (sky + 1) % skies.length
  if (index === 5) yaw = pitch = speed.x = speed.y = 0
  if (index > 0 && index < 5) flags[index] = !flags[index]
  const atmosphere = skies[sky]!
  buttons[0]!.textContent = atmosphere[0]!.toUpperCase() + atmosphere.slice(1) + ' ↻'
  buttons.slice(1, 5).forEach((button, i) => (button.ariaPressed = String(flags[i + 1])))
  const strength = [1.05, 0.46, 0.08, 0.1, 0.2][sky]!
  look.update({
    atmosphere,
    ambientStrength: sky === 1 ? 0.78 : 1,
    palette: flags[1] ? 'resurrect64' : 'off',
    edges: !!flags[2],
    hybridScreen: !!flags[3],
    sun: { sunKey: atmosphere, direction3D: at(-1, 0.79, 0.61), colour: [1, 0.9, 0.71], strength, shadowRadius: 7 },
    pointLights:
      sky === 0
        ? []
        : [1.95, 4, 6, 8, 3.94].map((x, i) => ({
            position3D: at(x, 1.7, i === 4 ? 4.98 : 0.85),
            radius: i === 4 ? 3 : 2.45,
            strength: i === 4 ? 0.78 : 0.6,
            colour: i === 4 ? [1, 0.78, 0.54] : [1, 0.51, 0.17],
          })),
  })
}
buttons.forEach((button, i) => button.addEventListener('click', () => select(i)))
select(-1)
const game: core.Game<number> = {
  init(_, world) {
    for (const [i, { id }] of automataBase3D.entries()) scene.spawnFigure3D(world, id, { position3D: feet[i]! })
    scene.stepFigures3D(world)
    return 0
  },
  update(state) {
    for (const [i, action] of controls.actions.slice(0, 5).entries()) if (core.wasPressed(action.id)) select(i)
    const turns = scene.lookTurns3D(speed, scene.readLook3D(), settings, core.secondsFromTicks(1))
    for (const turn of Object.values(turns)) {
      if (turn.x || turn.y) dirty = true
      yaw += (turn.x * Math.PI) / 180
      pitch = core.clamp(pitch + (turn.y * Math.PI) / 180, -0.32, 0.47)
    }
    if (core.wasPressed('recenter')) select(5)
    return state
  },
  draw({ world }) {
    const angle = yaw - 0.035
    const position3D = at(4 + Math.sin(angle) * 3.43, 1.36 + 3 * pitch, 3.7 + Math.cos(angle) * 3.43)
    studio.camera3D({ position3D, target3D: at(4, 0.97, 3.7), near: 0.1, far: 35 })
    const poses = [...world.query(scene.pose3D)]
    for (const [i, { id }] of automataBase3D.entries())
      studio.drawFigure3D(id + (flags[4] ? '-splat' : ''), poses[i]!.get(scene.pose3D)!, { owner: 60001 + i })
  },
}
let state = core.provide(own, () => core.newState(game, { players: 1, seed: 7 }))
function live() {
  tick++
  state = core.provide(own, () => core.step(game, state, input.real()))
  if (dirty || sky === 3 || flags[3]) stage.draw(game, state)
  dirty = false
  requestAnimationFrame(live)
}
stage.limitPixelRatio(1)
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
