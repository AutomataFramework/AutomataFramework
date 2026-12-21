import * as core from '@automataframework/core'
import * as scene from '@automataframework/3d/scene'
import * as studio from '@automataframework/3d'
import { automataBase3D } from '@automataframework/base-3d'
import { vintageBox3D, vintageLook3D, vintageInspection3D, type VintageSettings3D } from '@automataframework/vintage-3d'
import { playInput } from '../../../shell/src/features/play-input/input.ts'
const at = (x: number, y: number, z: number) => ({ x, y, z })
const parent = document.querySelector('main')!
const buttons = [...document.querySelectorAll('button')]
const query = new URLSearchParams(location.search)
const skies = ['day', 'dusk', 'night', 'rain', 'fog'] as const
let sky = Math.max(0, skies.indexOf(query.get('atmosphere') as (typeof skies)[number]))
const flags = ['', 'palette', 'edges', 'crt', 'surface'].map(
  (key, i) => query.get(key) === ['', 'resurrect64', '1', '1', 'splat'][i],
)
const feet = [at(3.4, 0, 3.58), at(4.58, 0, 3.82)]
const read = async (path: string) => (await fetch(path)).blob()
const built = async (name: string) => new Uint8Array(await (await read('built/courtyard/' + name)).arrayBuffer())
const lightField = studio.readLightField3D(await built('light.bin'))
const shell = studio.readBuiltScene3D(await built('shell.glb'), { light: lightField })
type Fixture = [Parameters<typeof vintageBox3D>[0], number, number, number, number, number, number]
const boxes: Fixture[] = await (await fetch('content/fixtures.json')).json()
const fixtures = boxes.map(([m, x, y, z, w, h, d], i) => vintageBox3D(m, at(x, y, z), at(w, h, d), 1000 + i))
const lamps = boxes
  .filter(([m]) => m === 'glow')
  .map(([, x, y, z]) => ({ position3D: at(x, y, z), radius: z > 4 ? 3.5 : 3.3, colour: [1, 0.61, 0.24] as const }))
let dirty = true
const lessMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
const look = vintageLook3D({ time: () => core.secondsFromTicks(state.tick), lessMotion })
const own = core.createContext()
const builtScene = { meshes: [...shell.meshes, ...fixtures] }
const manifest: core.Manifest = await (await fetch('automata.json')).json()
manifest.assets = automataBase3D.map((f) => f.asset)
const options = { parent, pixelArt: false, read, manifest }
const stage = await core.provide(own, () => studio.openStage3D({ looks: [look], scene: builtScene })(options))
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
  if (index === 0) sky = (sky + 1) % skies.length
  if (index === 5) yaw = pitch = speed.x = speed.y = 0
  if (index > 0 && index < 5) flags[index] = !flags[index]
  const atmosphere = skies[sky]!
  buttons[0]!.textContent = atmosphere[0]!.toUpperCase() + atmosphere.slice(1) + ' ↻'
  buttons.slice(1, 5).forEach((button, i) => (button.ariaPressed = String(flags[i + 1])))
  document.querySelector('header')!.textContent = `Vintage courtyard · ${atmosphere} · ${flags[4] ? 'Splat' : 'Mesh'}`
  look.update({ ...lighting(sky, !!flags[1]), edges: !!flags[2], hybridScreen: !!flags[3] })
}
function lighting(index: number, palette = false): Partial<VintageSettings3D> {
  const atmosphere = skies[index]!
  const lamp = [0.14, 0.74, 0.98, 0.87, 0.56][index]!
  const strength = [1.05, 0.46, 0.08, 0.1, 0.2][index]!
  return {
    lightField,
    atmosphere,
    contactPools: feet.map((position3D) => ({ position3D, radius: 0.58, strength: 0.67 })),
    ambientStrength: index === 1 ? 0.78 : index === 2 ? 1.45 : 1,
    palette: palette ? 'resurrect64' : 'off',
    sun: { sunKey: atmosphere, direction3D: at(-1, 0.79, 0.61), colour: [1, 0.9, 0.71], strength, shadowRadius: 7 },
    pointLights: lamps.map((light) => Object.assign({ strength: lamp }, light)),
  }
}
buttons.forEach((button, i) => button.addEventListener('click', () => select(i)))
select(-1)
const courtyard = (background?: boolean): core.Game<number> => ({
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
    const live = background === undefined
    const angle = (live ? yaw : 0) - 0.035
    const position3D = at(4 + Math.sin(angle) * 3.43, 1.36 + 3 * (live ? pitch : 0), 3.7 + Math.cos(angle) * 3.43)
    const target3D = at(4, live && innerHeight > innerWidth ? 0.76 : 0.97, 3.7)
    studio.camera3D({ position3D, target3D, near: 0.1, far: 35 })
    const poses = [...world.query(scene.pose3D)]
    for (const [i, { id }] of automataBase3D.entries())
      if (!background || i)
        studio.drawFigure3D(id + (live && flags[4] ? '-splat' : ''), poses[i]!.get(scene.pose3D)!, { owner: 60001 + i })
  },
})
const game = courtyard()
let state = core.provide(own, () => core.newState(game, { players: 1, seed: 7 }))
function animate() {
  state = core.provide(own, () => core.step(game, state, input.real()))
  if (dirty || sky === 3 || flags[3]) stage.draw(game, state)
  dirty = false
  requestAnimationFrame(animate)
}
stage.limitPixelRatio(2)
new ResizeObserver(() => {
  stage.fit(parent.clientWidth, parent.clientHeight)
  dirty = true
}).observe(parent)
animate()
const views = skies.map((station, i) => ({ station: String(station), settings: lighting(i) }))
views.push({ station: 'dusk-palette', settings: lighting(1, true) })
const canvas = document.createElement('canvas')
const inspect = vintageInspection3D({ ...options, canvas }, builtScene, views, courtyard, 60001)
const tools = { inspect, read: stage.readTargets3D, yaw: () => yaw, rendererName3D: stage.rendererName3D }
Object.assign(globalThis, { __automata3D: tools })
