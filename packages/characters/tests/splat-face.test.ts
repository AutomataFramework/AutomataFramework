import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { automataBase, automataTemplates } from '@automataframework/base-figures'
import { bakeModel } from '@automataframework/3d/bake'
import { readSkin, readSplats } from '@automataframework/3d/scene'
import type { FigureCloud } from '@automataframework/3d'
import { applySplatFace, expressions, mouthShapes, prepareSplatFace, restFeet, type Expression } from '../src/index.ts'
import { defaultAppearance, shapeFace } from '../src/author.ts'
import { bodyRegions3D } from '../src/texture-atlas/skin.ts'
import { shapeBody } from './files.ts'

function controls(name: Expression, x = 0) {
  const pose = expressions[name]
  const lids = Math.max(0, pose.lids)
  return {
    ...restFeet().face,
    pose,
    brows: pose.brows,
    browLift: { left: pose.brows, right: pose.brows },
    lids: { left: lids, right: lids },
    eyeGaze: { x, y: 0 },
  }
}

function galleryCloud(index: number) {
  const { id, asset, content } = automataBase[index]!
  const recipe = new URL('../../examples-3d/figure/public/' + content.path, import.meta.url)
  const { bake, rig } = JSON.parse(readFileSync(recipe, 'utf8'))
  const mesh = readFileSync(new URL('../../base-figures/' + asset.path, import.meta.url))
  const result = bakeModel(id, mesh, { ...bake, names: rig })
  if (!result.ok) throw Error(result.problems[0]!.message)
  return result.value
}

function bare(index: number, gallery = false) {
  const { splat, id } = automataBase[index]!
  const bytes = gallery ? galleryCloud(index) : readFileSync(new URL('../../base-figures/' + splat, import.meta.url))
  const file = readSplats(id, bytes)
  if (!file.ok) throw Error(file.problems[0]!.message)
  const skin = readSkin(file.value, id)
  if (!skin.ok) throw Error(skin.problems[0]!.message)
  const head = skin.value.joints.findIndex((joint) => joint.name === 'head')
  const part = file.value.splats[0]!
  const cloud: FigureCloud = {
    kind: 'cloud',
    positions: new Float32Array(part.positions),
    colors: Uint8Array.from(part.colours, (value) => Math.round(value * 255)),
    scales: new Float32Array(part.scales),
    rotations: new Float32Array(part.rotations),
    opacity: new Float32Array(part.opacity),
    joints: new Uint16Array(part.joints!),
    weights: new Float32Array(part.weights!),
  }
  const faceLandmarks = automataTemplates[index]!.faceLandmarks
  const body = shapeBody(id, defaultAppearance(id).body)
  const regions = bodyRegions3D(
    { ...body, joints: Array.from(cloud.joints), landmarks: faceLandmarks },
    cloud.positions,
  )
  return { cloud, regions, fallback: { head, faceLandmarks } }
}

for (const [index, { id }] of automataBase.entries()) {
  test(id + ' infers the same face as the author and seeks back to rest without drift', () => {
    const { cloud, regions, fallback } = bare(index)
    const face = prepareSplatFace(cloud, fallback)
    const tagged = prepareSplatFace({ ...cloud, regions })
    const rest = structuredClone(cloud)
    const first = { ...controls('joy', 0.32), ...mouthShapes.open, pupil: 0.88 }
    const result = applySplatFace(face, first)
    const saved = structuredClone(result)
    expect(saved).toEqual(applySplatFace(tagged, first))
    expect(saved.colors).not.toEqual(rest.colors)
    expect(saved.scales).not.toEqual(rest.scales)
    expect(saved.positions).not.toEqual(rest.positions)
    applySplatFace(face, controls('fear', -0.4))
    const neutral = applySplatFace(face, controls('neutral'))
    expect(neutral.positions).toEqual(rest.positions)
    expect(neutral.colors).toEqual(rest.colors)
    expect(neutral.scales).toEqual(rest.scales)
    expect(applySplatFace(face, first)).toBe(result)
    expect(result).toEqual(saved)
    expect(cloud).toEqual(rest)
  })
  test(id + ' gallery keeps the open and wide cavity clear of lip samples', () => {
    const { cloud, regions, fallback } = bare(index, true)
    expect(regions.filter((region) => region === 8).length).toBeGreaterThanOrEqual(2000)
    const face = prepareSplatFace(cloud, fallback)
    for (const shape of [mouthShapes.open, mouthShapes.wide]) {
      const { positions, colors } = applySplatFace(face, { ...controls('neutral'), ...shape })
      const middle = Array.from(regions.keys()).filter(
        (i) => regions[i] === 9 && Math.abs(positions[3 * i]! - face.centre3D.x) < face.span * 0.15,
      )
      const dark = middle.filter((i) => colors[3 * i]! < 65).map((i) => positions[3 * i + 1]!)
      const low = Math.min(...dark)
      const high = Math.max(...dark)
      expect(high - low).toBeGreaterThan(face.span * 0.16)
      const inside = middle.filter((i) => positions[3 * i + 1]! > low + 0.003 && positions[3 * i + 1]! < high - 0.003)
      expect(inside.length).toBeGreaterThan(5)
      expect(inside.every((i) => colors[3 * i]! < 85)).toBe(true)
    }
  })
  test(id + ' keeps lateral gaze through joy, anger, sorrow and disgust', () => {
    const { cloud, regions, fallback } = bare(index)
    const face = prepareSplatFace(cloud, fallback)
    for (const sign of [-1, 1]) {
      const dark = Array.from(regions.keys()).filter(
        (i) => regions[i] === 8 && sign * cloud.positions[i * 3]! > 0 && cloud.colors[i * 3]! < 38,
      )
      expect(dark.length).toBeGreaterThan(0)
      function center(name: Expression, x: number) {
        const { positions } = applySplatFace(face, controls(name, x))
        return dark.reduce((sum, i) => sum + positions[i * 3]!, 0) / dark.length
      }
      const travel = (name: Expression) => center(name, 0.4) - center(name, -0.4)
      const distance = travel('neutral')
      expect(distance).toBeGreaterThan(0.002)
      for (const expression of ['joy', 'anger', 'sorrow', 'disgust'] as const)
        expect(travel(expression)).toBeCloseTo(distance, 5)
    }
  })
}

test('body and face sliders move the animation with the sculpted eyes and lips', () => {
  const recipe = defaultAppearance(automataBase[1].id)
  const body = shapeBody(recipe.base, { ...recipe.body, height: 196, head: 0.95 })
  const mesh = shapeFace(body, {
    ...recipe.face,
    width: 0.8,
    jaw: 0.75,
    eyeSpacing: 0.95,
    eyeSize: 0.9,
    lips: 0.8,
    mouthWidth: 0.9,
  })
  const regions = bodyRegions3D(mesh, mesh.faceFrame.reference)
  const count = regions.length
  const cloud: FigureCloud = {
    kind: 'cloud',
    regions,
    positions: mesh.positions,
    joints: new Uint16Array(mesh.joints),
    weights: new Float32Array(mesh.weights),
    rotations: new Float32Array(count * 4),
    opacity: new Float32Array(count).fill(1),
    scales: new Float32Array(count * 3).fill(0.003),
    colors: Uint8Array.from(mesh.positions, (_, i) => (regions[Math.floor(i / 3)] === 8 ? 20 : 160)),
  }
  const face = prepareSplatFace(cloud)
  expect(face.centre3D.y).toBeGreaterThan(1.65)
  const { positions, colors } = applySplatFace(face, { ...controls('joy', 0.4), ...mouthShapes.open })
  const indices = Array.from(regions.keys())
  for (const sign of [-1, 1]) {
    const moved = indices.filter(
      (i) =>
        regions[i] === 8 && mesh.positions[3 * i]! * sign > 0 && positions[3 * i]! > mesh.positions[3 * i]! + 0.004,
    )
    expect(moved.length).toBeGreaterThan(3)
    const brows = indices.filter(
      (i) =>
        regions[i] === 10 &&
        mesh.positions[3 * i]! * sign > 0 &&
        positions[3 * i + 1]! > mesh.positions[3 * i + 1]! + 0.001,
    )
    expect(brows.length).toBeGreaterThan(3)
  }
  const cavity = indices.filter((i) => regions[i] === 9 && colors[3 * i]! < 80)
  expect(cavity.length).toBeGreaterThan(3)
  for (const index of cavity)
    expect(Math.abs(mesh.positions[3 * index + 1]! - face.centre3D.y + face.span * 0.48)).toBeLessThan(face.span * 0.1)
})

test('speech changes the width and depth of the recessed lip seam while blinks cover both pupils', () => {
  const { cloud, regions, fallback } = bare(0)
  const face = prepareSplatFace(cloud, fallback)
  const points = Array.from(regions.keys())
  const lips = points.filter((index) => regions[index] === 9)
  function shape(name: 'closed' | 'narrow' | 'open' | 'wide') {
    const frame = applySplatFace(face, { ...controls('neutral'), ...mouthShapes[name] })
    const recessed = lips.filter(
      (index) => frame.positions[index * 3 + 2]! < cloud.positions[index * 3 + 2]! && frame.colors[index * 3]! < 65,
    )
    const x = recessed.map((index) => frame.positions[index * 3]!)
    const y = recessed.map((index) => frame.positions[index * 3 + 1]!)
    return { count: recessed.length, width: Math.max(...x) - Math.min(...x), height: Math.max(...y) - Math.min(...y) }
  }
  expect(shape('closed').count).toBe(0)
  const narrow = shape('narrow')
  const open = shape('open')
  const wide = shape('wide')
  expect(narrow.count).toBeGreaterThan(0)
  expect(open.height).toBeGreaterThan(narrow.height)
  expect(wide.width).toBeGreaterThan(open.width)
  const dilated = applySplatFace(face, { ...controls('neutral'), pupil: 1 })
  const pupils = points.filter((index) => dilated.scales[index * 3]! > cloud.scales[index * 3]!)
  expect(pupils.length).toBeGreaterThan(0)
  const blink = applySplatFace(face, { ...controls('neutral'), lids: { left: 1, right: 1 } })
  for (const index of pupils) {
    expect(regions[index]).toBe(8)
    expect(blink.colors[3 * index]!).toBeGreaterThan(cloud.colors[3 * index]!)
  }
})
