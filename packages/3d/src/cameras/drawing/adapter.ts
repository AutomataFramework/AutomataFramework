import {
  BasicMultiChannelPerlinNoise,
  ConfinerExtension,
  FollowZoomExtension,
  HardLookAtAim,
  ImpulseField,
  ImpulseListenerNoise,
  OrbitFollowBody,
  PanTiltAim,
  SplineDollyBody,
  VirtualCamera,
  cameraState,
  spline,
  targetPose,
  type CameraState,
  type ConfinerBounds,
} from '@pmndrs/klipp'
import {
  add3D,
  distance3D,
  feelShake,
  motionLevel,
  scale3D,
  secondsFromTicks,
  subtract3D,
  type Renderer,
  type Vector3D,
} from '@automataframework/core'
import { pathPoint3D } from '../../camera-content/path.ts'
import { focalLength3D } from '../camera.ts'
import { pose } from '../../camera-rig/poses.ts'
import { type CameraFrame, shorten, wallOpacity } from './frame.ts'

type Point = CameraState['position']
const point = ({ x, y, z }: Vector3D): Point => [x, y, z]
const vector = ([x, y, z]: Point) => ({ x, y, z })

function bounds({ volume }: CameraFrame): ConfinerBounds | null {
  if (!volume?.region) return null
  const { region, world } = volume
  const center: Point = [world[12]!, world[13]!, world[14]!]
  const axis = (i: number) => ({ x: world[i]!, y: world[i + 1]!, z: world[i + 2]! })
  const scale = (i: number) => Math.sqrt(world[i]! ** 2 + world[i + 1]! ** 2 + world[i + 2]! ** 2)
  const x = scale(0),
    y = scale(4),
    z = scale(8)
  if (region.shape === 'sphere') return { center, radius: region.radius * Math.max(x, y, z) }
  const size = region.size3D
  return {
    center,
    halfExtents: [(x * size.x) / 2, (y * size.y) / 2, (z * size.z) / 2],
    rotation: [...point(scale3D(axis(0), 1 / x)), ...point(scale3D(axis(4), 1 / y)), ...point(scale3D(axis(8), 1 / z))],
  }
}

// Framework paths use uniform Catmull-Rom and straight segments. Klipp uses centripetal knots.
// Sample the saved place as a knot so even unevenly spaced rails meet the saved pose.
function rail(frame: CameraFrame, body: SplineDollyBody) {
  if (!frame.path) return
  const { at, path } = frame
  body.spline = spline.create(
    [Math.ceil(at) - 1, at, Math.floor(at) + 1].map((place) => point(pathPoint3D(path, place))),
  )
  body.position = 1
}

function noise(camera: VirtualCamera) {
  let previous: ReturnType<typeof feelShake>
  let remove: (() => void) | undefined
  let time = 0
  return (frame: CameraFrame, renderer: Renderer) => {
    const shake = motionLevel(renderer) ? undefined : feelShake(renderer)
    time = frame.time
    if (previous === shake) return
    remove?.()
    previous = shake
    if (!shake) return
    const field = new ImpulseField()
    field.clock = () => time
    time = secondsFromTicks(shake.tick)
    field.generate({ position: [0, 0, 0], direction: [0, 0.04, 0] })
    const perlin = new BasicMultiChannelPerlinNoise({
      seed: shake.seed,
      positionAmplitude: [0.08, 0.06, 0],
      positionFrequency: [16, 21, 0],
    })
    const listener = new ImpulseListenerNoise({ field, shake: perlin, gain: shake.strength })
    // Prime at the event tick so the first visible sample includes any skipped frames.
    listener.update(cameraState.create(), 0, true)
    remove = camera.addNoise({
      update(out) {
        listener.update(out, 0, false)
      },
    })
    time = frame.time
  }
}

function forward([x, y, z, w]: CameraState['quaternion']) {
  return { x: -2 * (x * z + w * y), y: 2 * (w * x - y * z), z: 2 * (x * x + y * y) - 1 }
}

function widthAt(frame: CameraFrame) {
  const { projection, position3D, target3D } = frame.rig.pose
  return projection.type === 'orthographic'
    ? projection.height
    : distance3D(position3D, target3D) / focalLength3D(1, projection.fieldOfView)
}

function blendPosition(out: CameraState, source: CameraState, frame: CameraFrame, dolly: boolean) {
  if (!frame.blend) return
  const { share, from } = frame.blend
  const end = cameraState.copy(cameraState.create(), out)
  // The saved eye already includes this tick's blend. Recover its destination unless the rail supplied it.
  if (!dolly)
    end.position = point(add3D(from.position3D, scale3D(subtract3D(vector(out.position), from.position3D), 1 / share)))
  const mixed = cameraState.create()
  cameraState.lerp(mixed, source, end, share)
  out.position = mixed.position
}

function cameraFor(first: CameraFrame, width: number, source?: CameraState) {
  const {
    settings,
    rig: { mode, id },
  } = first
  const camera = new VirtualCamera(id, { priority: first.priority })
  const target = targetPose.create()
  const follow =
    settings.body === 'OrbitFollowBody' && (mode === 'orbit' || mode === 'shoulder')
      ? new OrbitFollowBody(target, { damping: settings.shoulder.recenterSeconds })
      : undefined
  const dolly =
    settings.body === 'SplineDollyBody' && mode === 'rail' ? new SplineDollyBody({ positionUnits: 'knot' }) : undefined
  camera.body = follow ?? dolly ?? null
  const pan = settings.aim === 'PanTiltAim' ? new PanTiltAim() : undefined
  camera.aim = pan ?? (settings.aim === 'HardLookAtAim' ? new HardLookAtAim(target) : null)
  let frame = first
  let lastTime = first.time
  const shake = noise(camera)
  const fade = wallOpacity()
  let fades: Record<string, number> = {}
  const confiner = settings.extensions?.includes('ConfinerExtension')
    ? new ConfinerExtension<ConfinerBounds | null>(null)
    : undefined
  // The saved stack chooses the winning priority. Mix before confinement, aim, shake and sweeps.
  if (source) camera.addExtension({ applyAfter: 'body', update: (out) => blendPosition(out, source, frame, !!dolly) })
  if (confiner) camera.addExtension(confiner)
  const initialProjection = first.rig.pose.projection
  if (settings.extensions?.includes('FollowZoomExtension')) {
    camera.addExtension(
      new FollowZoomExtension(target, {
        width,
        orthographic: initialProjection.type === 'orthographic',
        damping: 0,
        fovRange: [1, 179],
      }),
    )
  }
  camera.addExtension({
    applyAfter: 'finalize',
    update(out) {
      out.position = point(shorten(frame, vector(out.position)))
    },
  })
  camera.addExtension({
    applyAfter: 'finalize',
    update(out) {
      fades = fade(frame, vector(out.position))
    },
  })
  function draw(next: CameraFrame, renderer: Renderer) {
    frame = next
    const saved = frame.rig.pose
    const { position3D, target3D, projection } = saved
    const distance = distance3D(position3D, target3D)
    const out = camera.state
    out.position = point(position3D)
    target.position = point(target3D)
    if (projection.type === 'perspective') out.fov = projection.fieldOfView
    else out.orthographicSize = projection.height / 2
    if (follow) {
      follow.radius = distance
      follow.horizontal.setValue(saved.yaw)
      follow.vertical.setValue(-saved.pitch)
    }
    if (dolly) rail(frame, dolly)
    if (pan) {
      pan.pan.setValue(saved.yaw)
      pan.tilt.setValue(-saved.pitch)
    }
    if (confiner) confiner.bounds = bounds(frame)
    shake(frame, renderer)
    camera.update(out, frame.time - lastTime, frame === first)
    lastTime = frame.time
    const eye = vector(out.position)
    const reach = pan ? distance : distance3D(eye, target3D)
    const focus = camera.aim ? add3D(eye, scale3D(forward(out.quaternion), reach)) : target3D
    const lens =
      projection.type === 'perspective'
        ? ({ type: projection.type, fieldOfView: out.fov } as const)
        : ({ type: projection.type, height: out.orthographicSize * 2 } as const)
    const close =
      projection.type === 'perspective'
        ? Math.abs(out.fov - projection.fieldOfView)
        : Math.abs(out.orthographicSize * 2 - projection.height)
    const settled = distance3D(eye, position3D) < 1e-6 && distance3D(focus, target3D) < 1e-6 && close < 1e-6
    return { saved, shot: settled ? saved : pose(eye, focus, lens), fades }
  }
  return { camera, draw, width }
}

export function cameraDrawing() {
  let last: CameraFrame | undefined
  let live: ReturnType<typeof cameraFor> | undefined
  function reset() {
    last = undefined
    live = undefined
  }
  function prepare(frame: CameraFrame | undefined, renderer: Renderer) {
    if (!frame) {
      reset()
      return
    }
    if (last && frame.time < last.time) reset()
    if (
      !live ||
      last?.settings !== frame.settings ||
      last.active !== frame.active ||
      last.rig.mode !== frame.rig.mode
    ) {
      const width = live && last?.settings === frame.settings ? live.width : widthAt(frame)
      live = cameraFor(frame, width, frame.blend ? live?.camera.state : undefined)
    }
    last = frame
    return live.draw(frame, renderer)
  }
  return { prepare, reset }
}
