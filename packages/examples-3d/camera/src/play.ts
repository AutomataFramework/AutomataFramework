import type { orbitRoom } from '../../orbit/src/turntable.ts'
import { gameTick } from '@automataframework/core'
import { stagePlace3D, galleryTools, extraAssets } from './stage.ts'
import * as core from '@automataframework/core'
import * as studio from '@automataframework/3d'
import * as scene from '@automataframework/3d/scene'
import { worldQuery3D } from '@automataframework/physics'
import { room, at, type ReadAsset } from '../../orbit/src/room.ts'
export async function play(readAsset: ReadAsset, orbit?: ReturnType<typeof orbitRoom>) {
  const query = new URLSearchParams(location.search)
  const shake = query.has('shake')
  const firstPerson = !orbit && query.get('rig') === 'firstPerson'
  const follow = !orbit && query.get('rig') === 'follow'
  const photo = follow && query.get('photo') === 'mono'
  const watchman = core.shared('watchman', { position3D: at(-3.5, 0, 0) })
  const settings = scene.cameras3D({
    shoulder:
      query.get('shoulder') === 'wide'
        ? {
            restTier: 'far',
            shoulder: 0.2,
            headHeight: 1.1,
            tiers: { near: 1.4, middle: 2.6, far: 4 },
          }
        : { headHeight: 1.58, boxAcross: 0.12, boxAlong: 0.12, leadSeconds: 0.03 },
  })
  let eyes = scene.createFirstPersonCamera(settings)
  const shoulder = scene.createShoulderCamera(settings)
  const followCamera = { facing: undefined as core.Facing | undefined, fades: {} as Readonly<Record<string, number>> }
  const camera = follow ? followCamera : firstPerson ? eyes : (orbit?.camera ?? shoulder)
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
  let walkDistance = 0

  function poseWatchman(simulation: core.Simulation, entity: core.Entity, half: number, swing: number) {
    scene.placeFigure(entity, {
      position3D,
      rotation3D: { x: 0, y: Math.sin(half), z: 0, w: Math.cos(half) },
    })
    scene.stepFigures(simulation.entities, () => [
      ({ rotations }, rig) => {
        for (const [i, joint] of rig.joints.entries()) {
          if (!joint.name.startsWith('upperLeg')) continue
          const angle = swing * (joint.name.endsWith('Left') ? 0.22 : -0.22)
          const { x, y, z, w } = joint.rotation3D,
            c = Math.cos(angle),
            s = Math.sin(angle)
          rotations.splice(i * 4, 4, c * x + s * w, c * y - s * z, c * z + s * y, c * w - s * x)
        }
      },
    ])
  }

  function walkForward(world: core.WorldQuery3D) {
    const ahead = scene.forward(eyes.yaw)
    const waist = { ...position3D, y: 0.9 }
    const next = at(
      core.clamp(waist.x + ahead.x * 0.035, -7.4, 5.4),
      waist.y,
      core.clamp(waist.z + ahead.z * 0.035, -6.1, 6.4),
    )
    const step = core.subtract3D(next, waist)
    const length = core.length3D(step)
    const hit = world.sweep(waist, next, 0.35, { skip: [id] })
    const moved = hit && length ? core.scale3D(step, Math.max(0, hit.distance - 0.001) / length) : step
    position3D.x += moved.x
    position3D.z += moved.z
    walkDistance += core.length3D(moved)
    return core.scale3D(moved, core.ticksPerSecond)
  }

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
      walkDistance = 0
      Object.assign(position3D, stagePlace3D(simulation, 'watchman'))
      eyes = scene.createFirstPersonCamera(settings)
      Object.assign(shoulder, scene.createShoulderCamera(settings))
      orbit?.reset()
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
          const entity = [...simulation.entities.query(scene.pose)][0]!
          if (firstPerson) {
            const world = worldQuery3D(simulation)
            const walking = core.isDown(simulation, 'walk')
            const target = {
              body: id,
              subject: 60001,
              ...scene.figureCameraView(simulation, entity),
              position3D,
              velocity3D: walking ? walkForward(world) : at(0, 0, 0),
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
            eyes = scene.stepFirstPersonCamera(simulation, eyes, controls, world, gameTick(state), settings)
            Object.assign(camera, eyes)
            const half = (Math.PI - (eyes.yaw * Math.PI) / 180) / 2
            poseWatchman(simulation, entity, half, walking ? Math.sin(walkDistance * 5) : 0)
            state.game.status = walking ? 'statusWalking' : 'statusReady'
            return
          }
          if (core.wasPressed(simulation, 'walk') && !direction) {
            direction = position3D.x < 0 ? 1 : -1
            if (shake) simulation.trigger(core.Events.hit, { direction3D: at(direction, 0, 0) })
          }
          position3D.x += direction * 0.035
          if (direction * position3D.x >= 3.5) {
            direction = 0
          }
          const facing = !orbit && !direction ? Math.PI / 2 : (direction * Math.PI) / 4
          poseWatchman(simulation, entity, facing, direction * Math.sin(position3D.x * 5))
          const target = {
            body: id,
            subject: 60001,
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
          } else if (orbit) orbit.step(controls, worldQuery3D(simulation))
          else
            Object.assign(
              shoulder,
              scene.stepShoulderCamera(
                simulation,
                shoulder,
                controls,
                worldQuery3D(simulation),
                gameTick(state),
                settings,
              ),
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
              : (orbit?.shot(position3D) ?? scene.shoulderShot(shoulder, settings, motion))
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
