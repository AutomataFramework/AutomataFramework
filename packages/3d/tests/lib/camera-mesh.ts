import { expect } from 'bun:test'
import { Box3, BufferAttribute, BufferGeometry, Ray, Triangle, Vector3 } from 'three/webgpu'
import { testSimulation } from '../../../../tests/lib/simulation.ts'
import { actors } from '../../src/figure-draw/view-mask/actors.ts'
import { maskView, viewGeometry } from '../../src/figure-draw/view-mask/index.ts'
import { readGlb } from '../../src/models/model.ts'
import { readSkin } from '../../src/models/skins.ts'
import { attributes3D } from '../../src/surfaces/skin.ts'
import type { Batch, DrawList } from '../../src/index.ts'
import {
  cameras3D,
  createFirstPersonCamera,
  figure as definition,
  firstPersonShot,
  followTarget,
  forward,
  readFigure,
  stepFirstPersonCamera,
} from '../../src/scene.ts'
import { checked } from './figure-fixture.ts'

const settings = cameras3D({ format: 4, firstPerson: { pitchLow: -85 } })
const simulation = testSimulation()
const zero = { x: 0, y: 0 }
const look = { mouse: zero, drag: zero, stick: zero }

export function cameraMesh(id: string, bytes: Uint8Array) {
  const model = checked(readGlb(id, bytes))
  const skin = checked(readSkin(model, id))
  const figure = checked(readFigure(definition({ format: 2, kind: 'figure3D', id, model: id }), { [id]: model }, {}))
  const head = skin.joints.findIndex((joint) => joint.name === 'head')
  expect(head).toBeGreaterThanOrEqual(0)
  const joints = new Float32Array(0)
  actors.set(joints, { subject: 1, head })
  const parts = model.meshes.map(({ positions, indices, regions, extras }, index) => {
    const binding = skin.primitives[index]!
    const points = Array.from({ length: positions.length / 3 }, (_, i) => new Vector3().fromArray(positions, i * 3))
    const geometry = new BufferGeometry()
      .setAttribute('position', new BufferAttribute(Float32Array.from(positions), 3))
      .setIndex(indices)
    const layer = extras && typeof extras === 'object' && 'automataLayer' in extras ? Number(extras.automataLayer) : 0
    const batch: Batch = {
      joints,
      uniforms: new Float32Array(0),
      geometry: { layer, vertices: new Float32Array(0), skin: attributes3D(binding), ...(regions && { regions }) },
    }
    const onHead = (i: number) => binding.joints[i * 4] === head
    return { geometry, batch, points, indices, onHead, regions }
  })
  const frame: DrawList = {
    projection: new Float32Array(16),
    faded: [],
    solid: { background: [], program: { pass: 'mesh' }, draws: parts.map((part) => part.batch) },
  }
  const target = { ...followTarget({ x: 0, y: 0, z: 0 }, forward(180)), ...figure.view, subject: 1 }
  function gaze(pitch: number, landing = false) {
    let camera = { ...createFirstPersonCamera(settings), pitch, yaw: 180 }
    for (let tick = 1; tick <= 3; tick++) {
      camera = stepFirstPersonCamera(
        simulation,
        camera,
        { target: { ...target, landed: landing && tick === 1 ? 18 : 0 }, look, recenter: false },
        null,
        tick,
        settings,
      )
    }
    const shot = firstPersonShot(camera, settings)
    const { x, y, z } = shot.position3D
    return { shot, eye: new Vector3(x, y, z), dip: camera.dip.value }
  }
  const body = parts[0]!
  const { shot } = gaze(0)
  maskView(frame, shot)
  const visible = viewGeometry(body.batch, body.geometry)!.index!.array
  const faces: Triangle[] = []
  for (let i = 0; i < visible.length; i += 3)
    faces.push(new Triangle(body.points[visible[i]!]!, body.points[visible[i + 1]!]!, body.points[visible[i + 2]!]!))
  function pullBack() {
    const mask = shot.mask!
    const centre = new Vector3(0, target.eyeHeight!, 0)
    expect(mask.pivot3D.y).toBeCloseTo(centre.y, 6)
    const bound = parts.flatMap((part) => part.points.filter((_, i) => part.onHead(i)))
    expect(bound.length).toBeGreaterThan(1000)
    const radius = bound.reduce((most, point) => Math.max(most, point.distanceTo(centre)), 0)
    expect(mask.within - radius).toBeGreaterThanOrEqual(0.07 - 1e-7)
    expect(mask.within - radius).toBeLessThan(0.071)
    const masked = parts.map(({ batch, geometry }) => viewGeometry(batch, geometry))
    for (const [index, part] of parts.entries()) {
      if (part.points.every((_, i) => part.onHead(i))) expect(masked[index]).toBeUndefined()
      expect(viewGeometry(part.batch, part.geometry, true)).toBe(part.geometry)
    }
    const steps = Array.from({ length: 56 }, (_, i) => (5 + i) / 100)
    for (const distance of [...steps, ...steps.toReversed()]) {
      maskView(frame, { ...shot, position3D: { ...mask.pivot3D, z: -distance } })
      for (const [index, { batch, geometry }] of parts.entries()) {
        expect(viewGeometry(batch, geometry)).toBe(distance <= mask.within ? masked[index] : geometry)
      }
    }
    // Every edge at the cut must have two incident faces, including the cap.
    const edges = new Map<string, number>()
    for (const { a, b, c } of faces) {
      for (const [from, to] of [
        [a, b],
        [b, c],
        [c, a],
      ] as const) {
        if (Math.min(from.y, to.y) < centre.y - 0.14) continue
        const key = [from.toArray().join(','), to.toArray().join(',')].toSorted().join('/')
        edges.set(key, (edges.get(key) ?? 0) + 1)
      }
    }
    expect(edges.size).toBeGreaterThan(20)
    expect([...edges.values()].filter((count) => count === 1)).toEqual([])
  }
  return { gaze, body, parts, pullBack, faces, target }
}

export function checkBaseView(mesh: ReturnType<typeof cameraMesh>) {
  const { gaze, body, faces } = mesh
  const { eye: level } = gaze(0)
  expect(level.z).toBeCloseTo(0.08, 6)
  expect(gaze(0, true).dip).toBeCloseTo(-0.1, 2)
  const head = new Set(body.points.filter((_, i) => body.onHead(i)))
  expect(head.size).toBeGreaterThan(1000)
  expect(faces.some(({ a, b, c }) => head.has(a) || head.has(b) || head.has(c))).toBe(false)
  // At level gaze every remaining triangle lies below the lower frustum plane or behind the near plane.
  const slope = Math.tan((34 * Math.PI) / 180)
  expect(
    faces.some(({ a, b, c }) =>
      [a, b, c].some((p) => p.z >= level.z + 0.05 && p.y >= level.y - (p.z - level.z) * slope),
    ),
  ).toBe(false)
  for (const pitch of [-80, -85]) {
    const { eye, shot } = gaze(pitch)
    expect(eye.z).toBeGreaterThan(0.18)
    expect(shot.near).toBe(0.05)
    const height = shot.near! * slope
    const near = new Box3(
      new Vector3((-height * 16) / 9, -height, shot.near!),
      new Vector3((height * 16) / 9, height, shot.near!),
    )
    const local = (p: Vector3) =>
      p
        .clone()
        .sub(eye)
        .applyAxisAngle(new Vector3(1, 0, 0), (pitch * Math.PI) / 180)
    expect(faces.some(({ a, b, c }) => near.intersectsTriangle(new Triangle(local(a), local(b), local(c))))).toBe(false)
    for (const side of [-1, 1]) {
      const toe = body.points.filter((p) => p.x * side > 0 && p.y < 0.09).toSorted((a, b) => b.z - a.z)[0]!
      const ray = new Ray(eye, toe.clone().sub(eye).normalize())
      expect(
        faces.some(({ a, b, c }) => {
          const hit = ray.intersectTriangle(a, b, c, false, new Vector3())
          return hit && hit.y > 0.1 && hit.y < eye.y
        }),
      ).toBe(false)
    }
  }
  mesh.pullBack()
}
