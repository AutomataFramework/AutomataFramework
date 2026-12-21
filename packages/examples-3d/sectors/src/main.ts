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
type Point = [number, number, number]
type Plan = { stations: { id: string; position3D: Point; lookAt3D: Point }[]; owners: Record<string, number> }
const { stations, owners }: Plan = await (await fetch('built/hall/world.json')).json()
let view = 0,
  palette = query.get('palette') === 'resurrect64'
const feet = [at(4.05, 0, 2.25), at(5.07, 0, 2.1)]
const built = async (name: string) => new Uint8Array(await (await fetch('built/hall/' + name)).arrayBuffer())
const lightField = studio.readLightField3D(await built('light.bin'))
const shell = studio.readBuiltScene3D(await built('shell.glb'), { light: lightField })
type Fixture = [Parameters<typeof vintageBox3D>[0], ...Point, ...Point]
const boxes: Fixture[] = await (await fetch('content/fixtures.json')).json()
const fixtures = boxes.map(([m, x, y, z, w, h, d], i) => vintageBox3D(m, at(x, y, z), at(w, h, d), 1000 + i))
const lamps = boxes.filter(([m]) => m === 'glow').map(([, x, y, z]) => at(x, y, z))
let dirty = true
const lessMotion = matchMedia('(prefers-reduced-motion: reduce)').matches
const look = vintageLook3D({ time: () => core.secondsFromTicks(state.tick), lessMotion })
const own = core.createContext()
const shaft = new Set([4, 5, 6, 7].map((i) => owners['terrace-' + i]))
const builtScene = { meshes: [...shell.meshes.filter((mesh) => !shaft.has(mesh.owner)), ...fixtures] }
const manifest: core.Manifest = await (await fetch('automata.json')).json()
manifest.assets = automataBase3D.map((f) => f.asset)
const options = { parent, pixelArt: false, read: (path: string) => fetch(path).then((r) => r.blob()), manifest }
const stage = await core.provide(own, () => studio.openStage3D({ looks: [look], scene: builtScene })(options))
const controls: core.Controls = await (await fetch('controls.json')).json()
controls.actions.push(...scene.controls3D.slice(1))
const input = playInput(stage, controls, core.defaultBindings(controls))
input.reader!.inPlay(true)
onkeydown = (e) => e.key === 'Escape' && document.pointerLockElement && document.exitPointerLock()
const speed = { x: 0, y: 0 }
let [yaw, pitch] = [0, 0]
function select(index: number) {
  dirty = true
  if (index === 0) sky = (sky + 1) % skies.length
  if (index === 1) view = (view + 1) % stations.length
  if (index === 1 || index === 3) yaw = pitch = speed.x = speed.y = 0
  if (index === 2) palette = !palette
  buttons[0]!.textContent = skies[sky]! + ' ↻'
  buttons[2]!.ariaPressed = String(palette)
  document.querySelector('header')!.textContent = 'Lantern Hall · ' + stations[view]!.id
  look.update(lighting(sky, palette))
}
function lighting(index: number, indexed = false): Partial<VintageSettings3D> {
  const atmosphere = skies[index]!
  const strength = [1.05, 0.46, 0.08, 0.1, 0.2][index]!
  const lamp = [0.85, 1, 2.4, 0.95, 0.8][index]!
  return {
    lightField,
    ambientStrength: index === 2 ? 2.8 : 1,
    atmosphere,
    contactPools: feet.map((position3D) => ({ position3D, radius: 0.58, strength: 0.67 })),
    palette: indexed ? 'resurrect64' : 'off',
    sun: { sunKey: atmosphere, direction3D: at(-1, 0.79, 0.61), colour: [1, 0.9, 0.71], strength, shadowRadius: 7 },
    pointLights: lamps.map((position3D) => ({ position3D, strength: lamp, radius: 5, colour: [1, 0.61, 0.24] })),
  }
}
buttons.forEach((button, i) => button.addEventListener('click', () => select(i)))
select(-1)
const hall = (background?: boolean, name?: string): core.Game<number> => ({
  init(_, world) {
    for (const [i, { id }] of automataBase3D.entries()) scene.spawnFigure3D(world, id, { position3D: feet[i]! })
    scene.stepFigures3D(world)
    return 0
  },
  update(state) {
    for (const [i, action] of controls.actions.slice(0, 3).entries()) if (core.wasPressed(action.id)) select(i)
    const turns = scene.lookTurns3D(speed, scene.readLook3D(), scene.cameras3D().look, core.secondsFromTicks(1))
    for (const turn of Object.values(turns)) {
      if (turn.x || turn.y) dirty = true
      yaw += (turn.x * Math.PI) / 180
      pitch = core.clamp(pitch + (turn.y * Math.PI) / 180, -0.32, 0.47)
    }
    if (core.wasPressed('recenter')) select(3)
    return state
  },
  draw({ world }) {
    const live = background === undefined
    const station = live ? stations[view]! : (stations.find((s) => s.id === name) ?? stations[0]!)
    const [a, b, c] = station.position3D
    const [x, y, z] = station.lookAt3D
    const angle = Math.atan2(x - a, c - z) + (live ? yaw : 0)
    const radius = core.length2D({ x: x - a, y: z - c })
    const target3D = at(a + radius * Math.sin(angle), live ? y - pitch * radius : y, c - radius * Math.cos(angle))
    studio.camera3D({ position3D: at(a, b, c), target3D, near: 0.1, far: 35 })
    const poses = [...world.query(scene.pose3D)]
    for (const [i, { id }] of automataBase3D.entries())
      if (!background || i) studio.drawFigure3D(id, poses[i]!.get(scene.pose3D)!, { owner: 60001 + i })
  },
})
const game = hall()
let state = core.provide(own, () => core.newState(game, { players: 1, seed: 7 }))
function animate() {
  state = core.provide(own, () => core.step(game, state, input.real()))
  if (dirty || sky === 3) stage.draw(game, state)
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
views.push({ station: 'dusk-palette', settings: lighting(1, true) }, { station: 'terrace', settings: lighting(0) })
const canvas = document.createElement('canvas')
const inspect = vintageInspection3D({ ...options, canvas }, builtScene, views, hall, 60001)
const tools = { inspect, read: stage.readTargets3D, yaw: () => yaw, rendererName3D: stage.rendererName3D }
Object.assign(globalThis, { __automata3D: tools })
