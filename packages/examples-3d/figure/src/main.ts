import { duo, movePair, route, selectedTake } from './route.ts'
import { portrait, portraitFile } from './portrait.ts'
import { motion as actorMotion } from '@automataframework/characters'
import { glass } from './glass.ts'
import { modernLook } from '@automataframework/3d/modern'
import { stagePlace3D, galleryTools } from '../../camera/src/stage.ts'
import { lookControls } from '../../pose/src/looks.ts'
import { cloth } from '@automataframework/cloth'
import { vintageLook } from '@automataframework/3d/vintage'
import * as core from '@automataframework/core'
import * as scene from '@automataframework/3d/scene'
import * as studio from '@automataframework/3d'
import { startGame } from '@automataframework/shell'

const wind = (tick: number) => 12 * core.sine(tick * 0.07)
function gust(tick: number) {
  const phase = Math.floor(core.secondsFromTicks(tick)) % 3
  return { x: phase === 0 ? 6 : 0, y: 0, z: phase === 1 ? 6 : 0 }
}

const at = (x: number, y: number, z: number) => ({ x, y, z })

async function start() {
  let stage: studio.Stage3D
  let figures: string[]
  const glassRenderers = new WeakSet<core.Renderer>()
  const stations = ['duo-front', 'duo-angle', 'face-hands', 'compare']
  const modes = ['mesh', 'splat', 'compare']
  const query = new URLSearchParams(location.search)
  const face = portrait(query)
  const take = face ? undefined : selectedTake(query)
  const bare = !!take || query.get('pair') === 'bare'
  const { look: inspection, connect } = studio.inspection()

  const motion = cloth({ wind: query.has('gust') ? gust : wind })
  let engine: core.Engine
  const controls = lookControls()
  const capture = query.has('inspect')
  const initialLook = face ? 'plain' : (query.get('look') ?? (bare ? 'plain' : 'vintage'))
  let { view, mode, yaw, pitch, subject, pair } = { view: 0, mode: 1, yaw: 0, pitch: 0, subject: 0, pair: 1 }
  let { inspecting, hidden } = { inspecting: false, hidden: false }
  const speed = { x: 0, y: 0 }
  function select(next: number, camera = next === 2 ? 3 : view % 3) {
    motion.reset()
    ;[mode, view] = [next, camera]
    yaw = pitch = speed.x = speed.y = 0
  }
  function status() {
    return {
      pair: pair ? 'pairAuthored' : 'pairBare',
      surface: ['surfaceMesh', 'surfaceSplat', 'surfaceCompare'][mode]!,
      view: ['viewFront', 'viewAngle', 'viewClose', 'viewCompare'][view]!,
    }
  }
  const game = core.defineGame<[], ReturnType<typeof status>>({
    traits: face ? [actorMotion] : [],
    kinds: [],
    versions: [],
    start(_, simulation) {
      const world = simulation.entities
      pair = bare ? 0 : 1
      view = 0
      const surface = modes.indexOf(query.get('surface') ?? '')
      select(surface < 0 ? (take ? 0 : 1) : surface)
      if (face) {
        face.update(simulation)
        return status()
      }
      for (const x of duo.sides)
        for (const id of figures) scene.spawnFigure(world, id, { position3D: { x, y: 0, z: 0 } })
      if (take) movePair(simulation, figures.slice(0, 4), take, true)
      else scene.stepFigures(world)
      return status()
    },
    systems: {
      onTick: [
        (simulation) => {
          const state = simulation.state
          if (take) movePair(simulation, figures.slice(0, 4), take)
          if (face) return face.update(simulation)
          controls.toggle(simulation)
          if (core.wasPressed(simulation, 'surface')) select((mode + 1) % 3)
          if (core.wasPressed(simulation, 'view')) select(view === 2 ? 2 : mode % 2, (view + 1) % 4)
          if (core.wasPressed(simulation, 'pair')) {
            pair = 1 - pair
            if (controls.active() !== 'modern') stage.look(pair ? 'vintage' : 'plain')
            select(mode, view)
          }
          const turns = scene.lookTurns(
            speed,
            scene.readLook(simulation),
            scene.cameras3D().look,
            core.secondsFromTicks(1),
          )
          for (const turn of Object.values(turns)) {
            yaw += (turn.x * Math.PI) / 180
            pitch = core.clamp(pitch + (turn.y * Math.PI) / 180, -0.45, 0.35)
          }
          if (core.wasPressed(simulation, 'recenter')) select(mode, view)
          state.game = status()
        },
      ],
      onPrepare: [
        (simulation, renderer) => {
          const state = simulation.state
          const travelling = take === 'route' && !pair
          const z = travelling ? route(core.gameTick(simulation)).z : 0
          const angle = -yaw + (view === 1 ? 0.55 : 0)
          const { top, bottom, left, right } = stage.view().uncovered
          const room = core.clamp(bottom - top, 1, right - left)
          const pullback = query.has('pullback') && !inspecting && !core.motionLevel(renderer)
          const zoom = pullback ? 12 ** core.clamp(core.secondsFromTicks(state.tick) / 4) : 1
          const distance = zoom * (view === 2 ? 1.21 : duo.distance) * (inspecting ? 1 : Math.max(1, 246 / room))
          const y =
            (view === 2 ? 1.29 - subject * 0.05 : duo.height) +
            (inspecting ? 0 : ((top + bottom - 288) * distance) / 618)
          studio.clear3D(renderer, '#52677e')
          studio.light(renderer, { ambient: 0.52, sunDirection3D: at(-0.55, 0.72, 0.8) })
          if (face) return face.draw(simulation, renderer, stage.canvas.width / stage.canvas.height)
          const focus = view === 2 ? duo.sides[0] : 0,
            eye = Math.max(0.3, y + distance * (duo.slope - pitch))
          const position3D = at(focus + Math.sin(angle) * distance, eye, z + Math.cos(angle) * distance)
          studio.camera(renderer, {
            position3D,
            target3D: at(focus, y, z),
            near: 0.2,
            far: pullback ? distance + 12 : 12,
          })
          studio.drawBox(renderer, {
            position3D: { ...stagePlace3D(simulation, 'platform'), z },
            scale3D: at(3, 0.18, travelling ? 18 : 1.65),
            color: '#34445b',
            owner: 1,
          })
          if (travelling) {
            for (let line = Math.floor(z) - 8; line <= z + 4; line++)
              studio.drawBox(renderer, {
                position3D: at(0, 0, line),
                scale3D: at(0.04, 0.005, 0.45),
                color: '#dbd4b7',
                owner: 1,
              })
          }
          if (query.has('glass') && !inspecting) glass(renderer, glassRenderers)
          const poses = [...simulation.query(scene.pose, scene.rig)]
          for (const [side, x] of duo.sides.entries()) {
            if (view === 2 && side) continue
            studio.drawCapsule(renderer, {
              position3D: at(x, 0, z),
              scale3D: at(0.68, 0.004, 0.44),
              color: '#182636',
              owner: 1,
            })
            const index = pair * 4 + (view === 3 ? subject + side : (view === 2 ? subject : side * 2) + mode)
            const selected = poses.find(
              (actor) => actor.get(scene.rig)!.figure === figures[index] && actor.get(scene.pose)!.root[12]! * x > 0,
            )!
            const pose = selected.get(scene.pose)!
            if (!hidden) studio.drawFigure(renderer, figures[index]!, pose, { owner: 2 + side, flexion: true })
          }
        },
      ],
    },
  })
  const tools = {}
  startGame(
    {
      ...game,
      modules: [
        ...(game.modules ?? []),
        {
          ...motion,
          build(target) {
            engine = target
            motion.build(target)
          },
        },
        studio.module3D({
          scene: 'stage',
          look: capture ? inspection.name : initialLook,
          looks: capture
            ? [inspection]
            : [
                vintageLook({ ready: (value) => (controls.vintage = value) }),
                modernLook({ ready: (value) => (controls.modern = value) }),
                studio.plainLook(),
                inspection,
              ],
        }),
        galleryTools(tools, async (surface, options) => {
          if (face) await face.open(options)
          figures = options.manifest.content.filter(({ kind }) => kind === 'figure3D').map(({ id }) => id)
          stage = surface
          controls.connect(stage)
          // Inspection owns its viewport while the shell is paused and may draw several poses per tick.
          const inspectionStage = { ...surface }
          let redraw: (() => void) | undefined
          const inspect = connect(inspectionStage, {
            owners: ['sky', 'stage', 'left', 'right'],
            figure: 'left',
            lights: 1,
            stations(id) {
              if (!redraw) throw Error('Wait for the first figure frame before inspecting.')
              inspecting = true
              const index = figures.findIndex((figure) => figure === id || figure === id + '-figure')
              pair = index >= 4 ? 1 : 0
              subject = index % 4 >= 2 ? 2 : 0
              inspectionStage.fit(512, 288)
              return stations.flatMap((station) => modes.slice(0, 2).map((look) => ({ station, look })))
            },
            select: ({ station, look }) => select(modes.indexOf(look), stations.indexOf(station)),
            draw(background) {
              hidden = background
              redraw?.()
            },
          })
          const modern = controls.modern

          Object.assign(tools, {
            portrait: face,
            inspect,
            yaw: () => yaw,
            stage: inspectionStage,
            vintage: controls.vintage,
            modern,
            springOffset(shift?: number) {
              studio.setSecondaryMotion(
                engine,
                shift === undefined
                  ? null
                  : {
                      id: 'inspection',
                      release() {},
                      step(_figure, _bones, _tick, offsets) {
                        for (let i = 0; i < offsets.length; i += 3) offsets[i] = shift
                      },
                    },
              )
            },
            pose3D: scene.pose,
            redraw: () => redraw?.(),
            select,
          })
          surface.fit = (...args) => {
            if (!inspecting) inspectionStage.fit(...args)
          }
          surface.draw = (active, state) => {
            if (inspecting) return
            redraw = () => inspectionStage.draw(active, state)
            redraw()
          }
        }),
      ],
    },
    face ? { read: portraitFile } : {},
  )
}

await start()
