import { clothDraw3D } from '@automataframework/characters-3d/draw'
import { vintageLook3D } from '@automataframework/vintage-3d'
import * as core from '@automataframework/core'
import * as scene from '@automataframework/3d/scene'
import * as studio from '@automataframework/3d'
import { playInput } from '../../../shell/src/features/play-input/input.ts'
const at = (x: number, y: number, z: number) => ({ x, y, z })
const parent = document.querySelector('main')!
const buttons = [...document.querySelectorAll('button')]
const stations = ['duo-front', 'duo-angle', 'face-hands', 'compare']
const modes = ['mesh', 'splat', 'compare']
const manifest: core.Manifest = await (await fetch('built/studio.json')).json()
const own = core.createContext()
const { pipeline, connect } = studio.inspection3D()
const wind = (tick: number) => 12 * Math.sin(tick * 0.07)
const motion = clothDraw3D(() => state.tick, wind)
const vintage = vintageLook3D({ cloth: motion.cloth })
const open = studio.openStage3D({ looks: [pipeline, vintage] })
const read = async (path: string) => (await fetch(path)).blob()
const stage = await core.provide(own, () => open({ parent, pixelArt: false, read, manifest }))
const controls: core.Controls = await (await fetch('controls.json')).json()
controls.actions.push(...scene.controls3D.slice(1))
const input = playInput(stage, controls, core.defaultBindings(controls))
input.reader!.inPlay(true)
onkeydown = (e) => (e.key === 'Escape' && document.pointerLockElement ? document.exitPointerLock() : undefined)
onkeyup = (event) => event.code === 'Space' && event.preventDefault()
let { view, mode, yaw, pitch, subject, pair } = { view: 0, mode: 0, yaw: 0, pitch: 0, subject: 0, pair: 0 }
let { hidden, paused } = { hidden: false, paused: false }
const speed = { x: 0, y: 0 }
const { look: settings } = scene.cameras3D()
function select(next: number, camera = next === 2 ? 3 : view % 3) {
  motion.reset()
  ;[mode, view] = [next, camera]
  yaw = pitch = speed.x = speed.y = 0
  buttons.slice(4).forEach((button, i) => (button.ariaPressed = String(i === pair)))
  buttons.slice(0, 3).forEach((button, i) => (button.ariaPressed = String(i === mode)))
  const titles = ['Front', 'Three-quarter', 'Face & hands', 'Mesh ←  |  → Splat']
  document.querySelector('span')!.textContent = titles[view]!
}
const cycle = () => select(view === 2 ? 2 : mode % 2, (view + 1) % 4)
function show(index: number) {
  stage.look(index ? 'vintage' : 'plain')
  pair = index
  select(mode, view)
}
buttons.forEach((button, i) =>
  button.addEventListener('click', () => (i < 3 ? select(i) : i === 3 ? cycle() : show(i - 4))),
)
select(Math.max(0, modes.indexOf(new URLSearchParams(location.search).get('surface') ?? '')))
const game: core.Game<number> = {
  init(_, world) {
    for (const x of [-0.55, 0.55])
      for (const { id } of manifest.content) scene.spawnFigure3D(world, id, { position3D: { x, y: 0, z: 0 } })
    scene.stepFigures3D(world)
    return 0
  },
  update(state) {
    if (core.wasPressed('surface')) select((mode + 1) % 3)
    if (core.wasPressed('view')) cycle()
    if (core.wasPressed('pair')) show(1 - pair)
    const turns = scene.lookTurns3D(speed, scene.readLook3D(), settings, core.secondsFromTicks(1))
    for (const turn of Object.values(turns)) {
      yaw += (turn.x * Math.PI) / 180
      pitch = core.clamp(pitch + (turn.y * Math.PI) / 180, -0.35, 0.45)
    }
    if (core.wasPressed('recenter')) select(mode, view)
    return state
  },
  draw({ world }) {
    const close = view === 2
    const angle = yaw + (view === 1 ? 0.55 : 0)
    const distance = close ? 1.21 : Math.max(2.65, (1.8 * parent.clientHeight) / parent.clientWidth)
    const focus = close ? -0.55 : 0
    const y = close ? 1.29 - subject * 0.05 : 0.88
    studio.clear3D('#52677e')
    studio.light3D({ ambient: 0.52, sunDirection3D: at(-0.55, 0.72, 0.8) })
    const position3D = at(focus + Math.sin(angle) * distance, y + distance * (pitch + 0.1), Math.cos(angle) * distance)
    studio.camera3D({ position3D, target3D: at(focus, y, 0), near: 0.2, far: 12 })
    studio.drawBox3D({ position3D: at(0, -0.09, 0), scale3D: at(3, 0.18, 1.65), color: '#34445b', owner: 1 })
    const poses = [...world.query(scene.pose3D)]
    for (const [side, x] of [-0.55, 0.55].entries()) {
      if (close && side) continue
      studio.drawCapsule3D({ position3D: at(x, 0, 0), scale3D: at(0.68, 0.004, 0.44), color: '#182636', owner: 1 })
      const index = pair * 4 + (view === 3 ? subject + side : (close ? subject : side * 2) + mode)
      const pose = poses[side * manifest.content.length + index]!.get(scene.pose3D)!
      if (!hidden) studio.drawFigure3D(manifest.content[index]!.id, pose, { owner: 2 + side })
    }
  },
}
let state = core.provide(own, () => core.newState(game, { players: 1, seed: 1 }))
function live() {
  if (paused) return
  state = core.provide(own, () => core.step(game, state, input.real()))
  stage.draw(game, state)
  requestAnimationFrame(live)
}
onresize = () => stage.fit(parent.clientWidth, parent.clientHeight)
stage.limitPixelRatio(1.5)
stage.fit(parent.clientWidth, parent.clientHeight)
live()
const inspect = connect(stage, {
  owners: ['sky', 'stage', 'left', 'right'],
  figure: 'left',
  lights: 1,
  stations(id) {
    paused = true
    pair = /^(keeper|watchman)/.test(id ?? '') ? 1 : 0
    subject = /^(automata-girl|keeper)/.test(id ?? '') ? 2 : 0
    stage.fit(512, 288)
    return stations.flatMap((station) => modes.slice(0, 2).map((look) => ({ station, look })))
  },
  select: ({ station, look }) => select(modes.indexOf(look), stations.indexOf(station)),
  draw(background) {
    hidden = background
    stage.draw(game, state)
  },
})
const redraw = () => stage.draw(game, state)
const studioView = { inspect, yaw: () => yaw, stage, vintage, motion, redraw }
Object.assign(globalThis, { __automata3D: { ...studioView, rendererName3D: stage.rendererName3D } })
