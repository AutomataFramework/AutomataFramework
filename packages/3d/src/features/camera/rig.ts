// The one file that uses Klipp (Adapter): Klipp is young and its API may change, so replacing it, or following a
// breaking release, touches this file alone. Klipp runs in `draw` only; nothing it does is ever in the state.
import {
  BlendCurves,
  HardLockToTargetBody,
  HardLookAtAim,
  Klipp,
  type ExtensionPiece,
  OrbitFollowBody,
  SplineDollyBody,
  type TargetPose,
  VirtualCamera,
  spline,
  targetPose,
} from '@pmndrs/klipp'
import type { Area, Camera, Shot } from '@automataframework/core'

type Point = readonly [number, number, number]
/** Pulls a camera's body in toward its pivot, as our own spring arm and orbit zoom do (an Extension in the body slot). */
export type Pull = (position: [number, number, number], pivot: Point) => [number, number, number]

const pose = (): TargetPose => targetPose.create()
const put = (target: TargetPose, at: Point): void => {
  target.position[0] = at[0]
  target.position[1] = at[1]
  target.position[2] = at[2]
}

function pulling(pivot: TargetPose, pull: Pull): ExtensionPiece {
  return {
    applyAfter: 'body',
    update(out) {
      const [x, y, z] = pull(
        [out.position[0] ?? 0, out.position[1] ?? 0, out.position[2] ?? 0],
        [pivot.position[0] ?? 0, pivot.position[1] ?? 0, pivot.position[2] ?? 0],
      )
      out.position[0] = x
      out.position[1] = y
      out.position[2] = z
    },
  }
}

/**
 * Klipp set up for one level (Type Object: each area's numbers make its own virtual camera). `frame` points the
 * targets at the player, picks the area's camera (a cut, never a blend) and gives the shot.
 */
export function createRig(areas: readonly Area[], pulls: { shoulder: Pull; orbit: Pull }) {
  const klipp = new Klipp({ defaultBlend: { curve: BlendCurves.cut, time: 0 } })
  const pivot = pose()
  const look = pose()
  const cameras = new Map<
    string,
    { camera: VirtualCamera; orbit?: OrbitFollowBody; dolly?: SplineDollyBody; area: Area }
  >()
  for (const area of areas) {
    const camera = new VirtualCamera(area.id, { priority: 0 })
    klipp.add(camera)
    if (area.mode === 'fixed') {
      const rail = spline.create(
        (area.rail ?? []).map((p) => [p[0], p[1], p[2]]),
        { tension: 1 },
      )
      const dolly = new SplineDollyBody({ spline: rail, positionUnits: 'distance', damping: 0 })
      camera.body = dolly
      camera.aim = new HardLookAtAim(look)
      cameras.set(area.id, { camera, dolly, area })
    } else {
      const orbit = new OrbitFollowBody(pivot, {
        radius: area.distance ?? (area.mode === 'orbit' ? 12 : 6),
        bindingMode: 'worldSpace',
        damping: 0,
        horizontal: { damping: 0, wrap: true, range: [-180, 180] },
        vertical: { damping: 0, range: [-89, 89] },
      })
      camera.body = orbit
      camera.addExtension(pulling(pivot, area.mode === 'orbit' ? pulls.orbit : pulls.shoulder))
      camera.aim = new HardLookAtAim(look)
      cameras.set(area.id, { camera, orbit, area })
    }
  }
  const scenePivot = pose()
  const sceneLook = pose()
  const scene = new VirtualCamera('cutscene', { priority: 0 })
  scene.body = new HardLockToTargetBody(scenePivot)
  scene.aim = new HardLookAtAim(sceneLook)
  klipp.add(scene)

  return {
    setSize: (width: number, height: number): void => klipp.setSize(width, height),
    /**
     * This frame's shot: `pivot` is what the body circles (the player's head, or a shoulder), `look` what it faces.
     * A cutscene's own shot wins while one plays.
     */
    frame(camera: Camera, at: { pivot: Point; look: Point; feet: Point }, cutscene: Shot | null, dt: number) {
      put(pivot, at.pivot)
      put(look, at.look)
      for (const [id, one] of cameras) one.camera.priority = id === camera.area ? 10 : 0
      const own = cameras.get(camera.area)
      if (own?.orbit) {
        // Klipp's 0 degrees sits behind +z; ours faces +x, so the turn is a quarter round on.
        own.orbit.horizontal.setValue((camera.yaw * 180) / Math.PI + 90)
        own.orbit.vertical.setValue((camera.pitch * 180) / Math.PI)
        own.orbit.radius = (own.area.distance ?? (own.area.mode === 'orbit' ? 12 : 6)) * camera.zoom
      }
      if (own?.dolly?.spline) own.dolly.position = spline.nearest(own.dolly.spline, [...at.feet])
      scene.priority = cutscene ? 100 : 0
      if (cutscene) {
        put(scenePivot, cutscene.from)
        put(sceneLook, cutscene.to)
      }
      klipp.update(dt)
      return klipp.shot
    },
  }
}
