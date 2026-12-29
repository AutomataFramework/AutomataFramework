import { test, expect } from 'bun:test'
import { Line3, Vector3 } from 'three/webgpu'
import { skinned } from '../src/chains/proxies.ts'
import { createEngine, createSimulationHost } from '@automataframework/core'
import { boneRows, setSecondaryMotion, type Geometry } from '@automataframework/3d'
import { shapeBody } from '../../characters/tests/files.ts'
import { shapeFace, bodyColliders } from '../../characters/src/author.ts'
import { fitting3D } from '../../characters/src/garment-drape/fitting.ts'
import { fitOutfit3D, outfitLayers3D } from '../../characters/src/outfit/outfit.ts'
import { hairColliders } from '../../characters/src/garment-contact/hair.ts'
import { garmentSupports } from '../../characters/src/garment-contact/worn.ts'
import { fitHair3D } from '../../characters/src/hair/hair-build.ts'
import { height } from '../../characters/tests/layers.ts'
import { distanceTo } from '../../characters/tests/surface.ts'
import { collarIndices, crossing, patchIndices } from '../../characters/tests/hair-contact.ts'
import { skin, displace } from '../../characters/tests/poses.ts'
import { fixtureRenderer } from '../../3d/tests/lib/renderer.ts'
import { bindCloth } from '../../3d/src/figure-draw/cloth/binding.ts'
import { beginDeformation } from '../../3d/src/figure-draw/deform/deformers.ts'
import { stepSecondary } from '../../3d/src/figure-draw/deform/secondary.ts'
import { secondaryRows } from '../../3d/src/draw/figure.ts'
import { provider } from '../src/provider.ts'
import { motionRecipe, motionPose } from '../../../tests/lib/motion-fit.ts'
import { takes, frames } from './motion-log.ts'

function fit(id: string) {
  const recipe = motionRecipe(id)
  const body = shapeFace(shapeBody(recipe.base, recipe.body), recipe.face)
  const fitting = fitting3D(body)
  const garment = fitOutfit3D(fitting, recipe.outfit)
  const supports = garmentSupports(body, garment.layers, recipe.outfit)
  const hair = fitHair3D(body, recipe.hair, fitting.figure(), true, supports)
  const { particles, parts } = outfitLayers3D(body, garment, hair, recipe.outfit, {
    body: [],
    garment: [],
    hair: [],
    cards: [],
  })
  const rig = body.rig,
    order = rig.joints.map((_, i) => i)
  const geometry = {} as Geometry
  const colliders = bodyColliders(body, fitting.figure().supports)
  bindCloth(geometry, {
    rig,
    order,
    particles,
    colliders,
    hairColliders: hairColliders(body, supports, hair.scalp),
    attributes: new Float32Array(8),
  })
  const prepared = { parts: [geometry], rig, order, layerMask: 1 }
  const pose = motionPose(rig, recipe.base)
  return { prepared, parts, pose, garment, hair, outfit: recipe.outfit }
}

type Points = ReturnType<typeof skin>

function triangle(points: Points, indices: ArrayLike<number>, face: number) {
  return [0, 1, 2].map((corner) => points[indices[3 * face + corner]!]!)
}

// Tailored layers already touch in the skinned pose. Flag intersections that close
// more than a fabric thickness along either triangle's normal.
function separated(points: Points, face: Points, thickness: number) {
  const distances = points.map((point) => height(point, face))
  return Math.min(...distances) > thickness || Math.max(...distances) < -thickness
}

function jacketProbe({ garment, outfit, parts }: ReturnType<typeof fit>) {
  const index = outfit.findIndex(({ slot }) => slot === 'coat')
  const { panels, thickness } = outfit[index]!
  const coat = garment.layers[index]!
  const collar = coat.patches.findIndex(({ name }) => name === 'collar')
  const first = coat.patches.slice(0, collar).reduce((sum, { nu, nv }) => sum + nu * nv, 0)
  const base = Array.from({ length: coat.patches[collar]!.nu }, (_, i) => first + i)
  const shell = patchIndices(
    coat,
    0,
    panels.reduce((sum, { nu, nv }) => sum + nu * nv, 0),
  )
  const shirt = parts.find((part) => part.extras.automataSlot === 'shirt')!
  const body = parts[0]!.mesh
  const bodyHits: number[] = [],
    shirtHits: number[] = []
  let opening = 0,
    peak = 0
  const peaks = { hem: 0, soft: 0 }
  return {
    shirt,
    peaks,
    check(tick: number, transforms: number[], worn: Points, knit: Points, flesh: Points) {
      const rest = skin(coat, transforms)
      const before = distanceTo(rest, shell),
        after = distanceTo(worn, shell)
      for (const i of base) opening = Math.max(opening, after(worn[i]!) - before(rest[i]!))
      for (const [i, point] of worn.entries()) {
        const { x, y, z } = rest[i]!
        peak = Math.max(peak, Math.hypot(point.x - x, point.y - y, point.z - z))
      }
      function pierced(points: Points, indices: ArrayLike<number>, posed: Points) {
        return (
          crossing(worn, coat.indices, points, indices, (outer, inner) => {
            const a = triangle(rest, coat.indices, outer)
            const b = triangle(posed, indices, inner)
            return separated(a, b, thickness) || separated(b, a, thickness)
          }) !== undefined
        )
      }
      if (pierced(flesh, body.indices, flesh)) bodyHits.push(tick)
      if (pierced(knit, shirt.mesh.indices, skin(shirt.mesh, transforms))) shirtHits.push(tick)
    },
    verify() {
      // The collar stand starts 3 mm inside the neckline.
      expect(opening).toBeLessThan(0.003)
      expect(peak).toBeLessThanOrEqual(0.005)
      expect(peaks.hem).toBeGreaterThan(0)
      expect(peaks.hem).toBeLessThanOrEqual(0.003)
      expect(peaks.soft).toBeGreaterThan(0)
      expect(peaks.soft).toBeLessThanOrEqual(0.005)
      expect(bodyHits).toEqual([])
      expect(shirtHits).toEqual([])
    },
  }
}

for (const testId of ['H8', 'H9', 'H11', 'H12'])
  test(
    testId + ' fitted mesh clearance',
    () => {
      const take = takes[testId]!
      const log = frames(take)
      const fitted = fit(take.cast[0]!)
      const { prepared, parts, pose, garment, hair } = fitted
      const probes: ReturnType<typeof jacketProbe>[] = []
      for (const stride of [1, 2]) {
        const slot = testId === 'H8' ? 'hat' : testId === 'H12' ? 'skirt' : 'coat'
        const jacket = slot === 'coat' ? jacketProbe(fitted) : undefined
        if (jacket) probes.push(jacket)
        const engine = createEngine(),
          renderer = fixtureRenderer(createSimulationHost())
        const solver = provider(
          undefined,
          (tick) => log[tick]!.wind,
          () => {},
        )
        let worst = 0,
          swing = 0
        setSecondaryMotion(engine, {
          id: 'cloth',
          ...solver,
          step(figure, bones, tick, offsets) {
            solver.step(figure, bones, tick, offsets)
            const contacts = figure.colliders.filter((surface) => surface.hairOnly)
            if (!tick) {
              expect(contacts.length).toBeGreaterThanOrEqual(testId === 'H12' ? 2 : 3)
              expect(contacts.some((surface) => surface.shape === 'plane')).toBe(testId === 'H8')
            }
            for (const [index, node] of figure.springs.entries()) {
              const delta = new Vector3().fromArray(offsets, index * 3)
              if (node.region !== 'hair') {
                if (jacket) jacket.peaks[node.region] = Math.max(jacket.peaks[node.region], delta.length())
                continue
              }
              const rest = new Vector3()
              skinned(bones, node, rest)
              swing = Math.max(swing, delta.length())
              const point = rest.clone().add(delta)
              for (const surface of contacts) {
                const start = new Vector3().copy(surface.offset3D!)
                if (surface.shape === 'plane') {
                  const normal = new Vector3().copy(surface.normal3D)
                  worst = Math.max(
                    worst,
                    Math.min(0, normal.dot(rest.clone().sub(start))) - normal.dot(point.clone().sub(start)),
                  )
                } else {
                  const axis = new Line3(
                    start,
                    surface.shape === 'capsule' ? new Vector3().copy(surface.tail3D) : start,
                  )
                  const distance = (p: Vector3) =>
                    p.distanceTo(axis.distanceSq() ? axis.closestPointToPoint(p, true, new Vector3()) : start)
                  worst = Math.max(worst, Math.min(surface.radius, distance(rest)) - distance(point))
                }
              }
            }
          },
        })
        const target = parts.find((part) => part.extras.automataSlot === slot)!
        const other = parts.find((part) => part.extras.automataSlot === (slot === 'skirt' ? 'body' : 'hair'))!
        const indices =
          slot === 'coat' ? collarIndices(garment.layers[target.extras.automataLayer - 1]!) : target.mesh.indices
        const body = parts[0]!.mesh
        const head = body.indices.filter((_, i, a) =>
          [0, 1, 2].some((k) => body.positions[3 * a[i - (i % 3) + k]! + 1]! > 1.32),
        )
        const cards = hair.layers
          .slice(0, 2)
          .flatMap((layer) => layer.indices)
          .filter((_, i, a) => a[i - (i % 3)]! >= hair.capVertices)
        const lower = other.mesh.indices.filter((_, i, a) =>
          [0, 1, 2].some((k) => other.mesh.positions[3 * a[i - (i % 3) + k]! + 1]! < 0.55),
        )
        const opposite = slot === 'skirt' ? lower : hair.layers.slice(0, 2).flatMap((layer) => layer.indices)
        expect(indices.length).toBeGreaterThan(0)
        let movement = 0
        const hits: number[] = [],
          faces: number[] = []
        for (let tick = 0; tick < log.length; tick += stride) {
          const input = log[tick]!
          const transforms = pose(input, tick)
          const rows = boneRows(prepared.order, transforms)
          beginDeformation(engine, renderer, tick)
          stepSecondary(renderer, prepared, 1, rows)
          const offsets = secondaryRows.get(rows)!
          if (!tick) expect(offsets.every((value) => value === 0)).toBe(true)
          function move({ mesh, binding }: typeof target) {
            const points = skin(mesh, transforms)
            displace(points, { joints: binding['_CLOTH_PARTICLES'], weights: binding['_CLOTH_WEIGHTS'] }, offsets)
            return points
          }
          const worn = move(target)
          if (slot === 'hat') {
            const rest = skin(target.mesh, transforms)
            worn.forEach(
              (p, i) =>
                (movement = Math.max(movement, Math.hypot(p.x - rest[i]!.x, p.y - rest[i]!.y, p.z - rest[i]!.z))),
            )
          }
          const points = move(other)
          if (jacket) {
            const flesh = skin(body, transforms)
            jacket.check(tick, transforms, worn, move(jacket.shirt), flesh)
            if (testId === 'H11' && crossing(points, cards, flesh, head) !== undefined) faces.push(tick)
          }
          if (crossing(points, opposite, worn, indices) !== undefined) hits.push(tick)
        }
        expect(hits).toEqual([])
        expect(faces).toEqual([])
        expect(movement).toBe(0)
        expect(swing).toBeGreaterThan(0.001)
        expect(worst).toBeLessThan(1e-6)
      }
      for (const probe of probes) probe.verify()
    },
    120000,
  )
