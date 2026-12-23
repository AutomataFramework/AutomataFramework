import { readAsset } from '@automataframework/shell'
import { modernLook3D } from '@automataframework/3d/modern'
import { galleryTools } from '../../camera/src/stage.ts'
import { lookControls } from '../../pose/src/looks.ts'
import { clothDraw3D } from '@automataframework/characters-3d/draw'
import * as core from '@automataframework/core'
import * as scene from '@automataframework/3d/scene'
import * as studio from '@automataframework/3d'
import * as cast from '@automataframework/characters-3d'
import { vintageLook3D } from '@automataframework/3d/vintage'
import { startGame } from '@automataframework/shell'

const camera = () => ({ yaw: 0, pitch: 0, speed: { x: 0, y: 0 } })

const wind = (tick: number) => 12 * Math.sin(tick * 0.07)

const built = async (name: string) => new Uint8Array(await (await readAsset('built/courtyard/' + name)).arrayBuffer())

const at = (x: number, y: number, z: number) => ({ x, y, z })

async function start() {
  const faces = [
    { eye: at(0.048, 1.647, 0.12), lips: at(0, 1.567, 0.136), skinColor: '#ad7154' },
    { eye: at(0.044, 1.505, 0.09), lips: at(-0.001, 1.434, 0.104), skinColor: '#ca9173' },
  ]
  const plaza = at(4.5, 0, 3.6)
  const script: cast.ActorScript3D[] = await (await readAsset('content/quartet.json')).json()

  const lightField = studio.readLightField3D(await built('light.bin'))
  let frame = 0

  const motion = clothDraw3D(() => frame, wind)
  const look = vintageLook3D({ lightField, cloth: motion.cloth })
  const courtyard = studio.readBuiltScene3D(await built('shell.glb'), { light: lightField })
  const controls = lookControls()
  let stage: studio.Stage3D
  const settings = scene.cameras3D().look

  const players = () => ({ pair: cast.livePair3D(plaza), troupe: cast.troupe3D(script) })
  const initial = () => ({
    ...camera(),
    ...players(),
    scene: 'sceneHandoff',
    status: 'tickNumber',
    tick: 0,
    hold: false,
  })
  type Show = ReturnType<typeof initial>
  const active = (show: Show) => (show.scene === 'sceneHandoff' ? show.pair : show.troupe)
  function poseShow(world: core.World, show: Show) {
    cast.poseCast3D(world, active(show), () => 0)
    show.tick = active(show).tick
    show.status = show.tick === cast.contactTick3D ? 'tickCue' : 'tickNumber'
  }
  const game = core.defineGame<[], Show>({
    traits: [cast.motion3D],
    kinds: [],
    versions: [],
    start(_, simulation) {
      const world = simulation.entities
      for (const id of ['watchman-figure', 'keeper-figure', 'watchman-figure', 'keeper-figure'])
        scene.spawnFigure3D(world, id).add(cast.motion3D)
      motion.reset()
      const show = initial()
      poseShow(world, show)
      return show
    },
    systems: {
      onTick: [
        (simulation) => {
          const state = simulation.state
          if (controls.toggle(simulation) === 'vintage') stage.setLook3D({ bloom: false })
          const world = simulation.entities
          const { game: show } = state
          const reset = core.wasPressed(simulation, 'recenter'),
            change = core.wasPressed(simulation, 'scene')
          if (reset) Object.assign(show, camera())
          const turns = scene.lookTurns3D(show.speed, scene.readLook3D(simulation), settings, core.secondsFromTicks(1))
          for (const turn of Object.values(turns)) {
            show.yaw += turn.x * 0.01745
            show.pitch = core.clamp(show.pitch + turn.y * 0.01745, -0.65, 0.4)
          }
          const [x, y] = core.stick(simulation, 'move')
          const cue = core.wasPressed(simulation, 'cue')
          if (core.wasPressed(simulation, 'hold')) show.hold = !show.hold
          if (x || cue) show.hold = true
          let target = active(show).tick + (x ? Math.sign(x) : Number(!show.hold))
          if (cue) target = cast.contactTick3D
          if (change) show.scene = show.scene === 'sceneHandoff' ? 'sceneEnsemble' : 'sceneHandoff'
          if (reset || change || y < -0.6 || target > 240) {
            target = 0
            show.hold = false
          }
          if (target < active(show).tick || change || reset) {
            motion.reset()
            Object.assign(show, players())
            poseShow(world, show)
          }
          while (active(show).tick < target) {
            if (show.scene === 'sceneHandoff') cast.stepLivePair3D(show.pair)
            else cast.stepTroupe3D(show.troupe)
            poseShow(world, show)
          }
        },
      ],
      onPrepare: [
        (simulation, renderer) => {
          const { game: show } = simulation.state
          frame = show.tick
          const { actors } = show.scene === 'sceneHandoff' ? show.pair : show.troupe
          const aspect = stage.canvas.width / stage.canvas.height
          const pair = actors.length === 2
          const width = pair ? 2 * (plaza.x - actors[0]!.position3D.x) + 0.78 : 2.42
          const radius = aspect > 2.4 ? 5.4 : Math.max(4.32, width / (0.65 * aspect) - 0.42)
          const contactPools = actors.map(({ position3D }) => ({ position3D, radius: 0.44, strength: 0.78 }))
          for (const pool of contactPools) studio.drawContactPool3D(renderer, pool)
          const { x, z } = plaza
          studio.camera3D(renderer, {
            fieldOfView: aspect < 1 ? Math.max(aspect < 0.8 ? 22 : 17.4, width * 7.45) : 36,
            position3D: at(x - radius * core.sine(show.yaw), 1.94 - show.pitch * 3, z + radius * core.cosine(show.yaw)),
            target3D: at(x, aspect < 0.8 ? 1.26 : aspect > 2.4 || aspect < 1 ? 1.2 : 0.96, z),
          })
          const size = cast.parcelWidth3D
          const parcel = { scale3D: at(size, size, size), color: '#ce8425', owner: 60100 }
          if (pair) studio.drawBox3D(renderer, { ...parcel, position3D: show.pair.object3D })
          const entities = [...simulation.query(scene.pose3D)]
          actors.forEach((_, i) => {
            const entity = entities[i]!,
              pose = entity.get(scene.pose3D)!
            studio.drawFigure3D(renderer, entity.get(scene.rig3D)!.figure, pose, { owner: 60001 + i })
            const { face } = entity.get(cast.motion3D)!.feet
            if (!face.mouth && !face.lids.left && !face.lids.right) return
            const head = entity.get(scene.rig3D)!.joints.indexOf('head') * 16
            const skin = new Float32Array(pose.matrices.slice(head, head + 16))
            for (const { mouth, ...part } of cast.paintedFace3D(skin, face, faces[i % 2]!))
              studio.drawCapsule3D(renderer, { ...part, owner: (mouth ? 60200 : 60001) + i })
          })
        },
      ],
    },
  })
  const tools = {}
  startGame({
    ...game,
    modules: [
      ...(game.modules ?? []),
      studio.module3D({
        looks: [look, modernLook3D({ scene: courtyard, lightField, cloth: motion.cloth }), studio.plainLook3D()],
      }),
      galleryTools(tools, (view) => {
        stage = view
        controls.connect(stage)

        if (controls.active() === 'vintage') stage.setLook3D({ bloom: false })
        Object.assign(tools, { stage, bytes: stage.gpuBytes3D })
      }),
    ],
  })
}

await start()
