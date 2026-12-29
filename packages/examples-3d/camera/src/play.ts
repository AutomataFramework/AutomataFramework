import { gameTick } from '@automataframework/core'
import { stagePlace3D, galleryTools, extraAssets } from './stage.ts'
import * as core from '@automataframework/core'
import * as studio from '@automataframework/3d'
import * as scene from '@automataframework/3d/scene'
import { worldQuery3D } from '@automataframework/physics'
import { room, at, type ReadAsset } from '../../orbit/src/room.ts'
export async function play(readAsset: ReadAsset, orbit: boolean) {
  const query = new URLSearchParams(location.search)
  const shake = query.has('shake')
  const firstPerson = !orbit && query.get('rig') === 'firstPerson'
  const follow = !orbit && query.get('rig') === 'follow'
  const photo = follow && query.get('photo') === 'mono'
  const watchman = core.shared('watchman', { position3D: at(-3.5, 0, 0) })
  const settings = scene.cameras3D({
    shoulder:
      orbit || new URLSearchParams(location.search).get('shoulder') === 'wide'
        ? {
            restTier: 'far',
            shoulder: 0.2,
            headHeight: orbit ? 1.4 : 1.1,
            tiers: { near: 1.4, middle: 2.6, far: 4 },
          }
        : { boxAcross: 0.12, boxAlong: 0.12, leadSeconds: 0.03 },
    orbit: { distance: 4.6, pitch: 0, pitchHigh: 12 },
  })
  let eyes = scene.createFirstPersonCamera(settings)
  const shoulder = scene.createShoulderCamera(settings),
    around = scene.createOrbitCamera(settings)
  const followCamera = { facing: undefined as core.Facing | undefined, fades: {} as Readonly<Record<string, number>> }
  const camera = follow ? followCamera : firstPerson ? eyes : orbit ? around : shoulder
  const {
    controls: looksControl,
    looks,
    assets,
    contactPools,
    physicsModule,
    init,
    fadeable,
    draw,
  } = await room(readAsset, (id) => camera.fades[id] ?? 1)
  const position3D = at(-3.5, 0, 0)
  let direction = 0
  const id = 'watchman-figure'
  const game = core.defineGame<[], { status: string }>({
    modules: follow
      ? [
          physicsModule,
          {
            name: 'watchman',
            build(engine) {
              engine.shared(watchman)
            },
          },
        ]
      : [physicsModule],
    traits: [],
    kinds: [],
    versions: [],
    start(_, simulation) {
      const world = simulation.entities
      direction = 0
      Object.assign(position3D, stagePlace3D(simulation, 'watchman'))
      eyes = scene.createFirstPersonCamera(settings)
      Object.assign(shoulder, scene.createShoulderCamera(settings))
      Object.assign(around, scene.createOrbitCamera(settings))
      init(simulation)
      scene.spawnFigure(world, id, { position3D })
      scene.stepFigures(world)
      return { status: 'statusReady' }
    },
    systems: {
      onTick: [
        (simulation) => {
          const state = simulation.state
          looksControl.toggle(simulation)
          if (core.wasPressed(simulation, 'walk') && !direction) {
            direction = position3D.x < 0 ? 1 : -1
            if (shake) simulation.trigger(core.Events.hit, { direction3D: at(direction, 0, 0) })
          }
          position3D.x += direction * 0.035
          if (direction * position3D.x >= 3.5) {
            direction = 0
          }
          const entity = [...simulation.entities.query(scene.pose)][0]!
          const facing = !orbit && !direction ? Math.PI / 2 : (direction * Math.PI) / 4
          scene.placeFigure(entity, {
            position3D,
            rotation3D: { x: 0, y: Math.sin(facing), z: 0, w: Math.cos(facing) },
          })
          scene.stepFigures(simulation.entities, () => [
            ({ rotations }, rig) => {
              for (const [i, joint] of rig.joints.entries()) {
                if (!joint.name.startsWith('upperLeg')) continue
                const angle = direction * Math.sin(position3D.x * 5) * (joint.name.endsWith('Left') ? 0.22 : -0.22)
                const { x, y, z, w } = joint.rotation3D,
                  c = Math.cos(angle),
                  s = Math.sin(angle)
                rotations.splice(i * 4, 4, c * x + s * w, c * y - s * z, c * z + s * y, c * w - s * x)
              }
            },
          ])
          const target = {
            body: id,
            subject: 60001,
            ...(firstPerson && scene.figureCameraView(simulation, entity)),
            position3D,
            velocity3D: at(direction * 2.1, 0, 0),
            facing3D: at(0, 0, -1),
            grounded: true,
            landed: 0,
          }
          const controls = {
            target,
            fadeable,
            look: scene.readLook(simulation),
            recenter: core.wasPressed(simulation, 'recenter'),
          }
          if (follow) {
            Object.assign(simulation.shared(watchman).position3D, position3D)
            scene.cameraRig3D(simulation, 'follow', worldQuery3D(simulation))
            if (photo && gameTick(state) === 1) {
              scene.useCamera3D(simulation, { mode: 'photo' })
              scene.cameraRig3D(simulation, 'follow', worldQuery3D(simulation))
            }
            followCamera.facing = scene.cameraFacing3D(simulation)
          } else if (firstPerson) {
            eyes = scene.stepFirstPersonCamera(
              simulation,
              eyes,
              controls,
              worldQuery3D(simulation),
              gameTick(state),
              settings,
            )
            Object.assign(camera, eyes)
          } else if (orbit)
            scene.updateOrbitCamera(simulation, around, controls, worldQuery3D(simulation), gameTick(state), settings)
          else
            scene.updateShoulderCamera(
              simulation,
              shoulder,
              controls,
              worldQuery3D(simulation),
              gameTick(state),
              settings,
            )
          state.game.status = direction ? 'statusWalking' : position3D.x < 0 ? 'statusReady' : 'statusBack'
        },
      ],
      onPrepare: [
        (simulation, renderer) => {
          if (follow) followCamera.fades = studio.drawnCameraFades(renderer)
          else {
            const motion = core.motionLevel(renderer)
            const shot = firstPerson
              ? scene.firstPersonShot(eyes, settings, motion)
              : orbit
                ? scene.orbitShot(around, settings, motion)
                : scene.shoulderShot(shoulder, settings, motion)
            shot.position3D.y = Math.max(0.3, shot.position3D.y)
            studio.camera(renderer, shot)
          }
          draw(renderer, simulation)
          studio.drawFigure(renderer, id, [...simulation.query(scene.pose)][0]!.get(scene.pose)!, {
            owner: 60001,
          })
        },
      ],
    },
  })
  return {
    ...game,
    modules: [
      extraAssets(assets),
      ...(shake
        ? [
            core.createFeel({
              format: 1,
              id: 'feel',
              kind: 'feel',
              entries: [{ id: 'hit', event: 'hit', camera: { trauma: 1, kickPercent: 100 } }],
            }),
          ]
        : []),
      ...game.modules!,
      studio.module3D({
        scene: 'stage',
        looks,
        cameraQuery3D: worldQuery3D,
        ...(photo && {
          photoCamera: (rig) => scene.setPhotoCamera(scene.openPhotoCamera(rig), { filter: 'mono' }),
        }),
        ...(follow && {
          beforeDraw3D({ camera: shot }) {
            Object.assign(followCamera, shot)
          },
        }),
      }),
      galleryTools({ camera, position3D }, (stage) => {
        looksControl.connect(stage)
        if (!orbit && stage.looks?.current() === 'vintage') stage.setLook3D({ ditherFades: true })
        Object.assign(stage, { contactPools })
      }),
    ],
  }
}
