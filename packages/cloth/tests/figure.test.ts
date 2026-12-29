import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { setSecondaryMotion, boneRows, type FigureCloth, type Geometry } from '@automataframework/3d'
import { boneNames, readGlb, readRig } from '@automataframework/3d/scene'
import { createEngine, createSimulationHost } from '@automataframework/core'
import { appearance, authorFigure } from '../../characters/src/author.ts'
import { files } from '../../characters/tests/files.ts'
import { matrices } from '../../characters/tests/poses.ts'
import { fixtureRenderer } from '../../3d/tests/lib/renderer.ts'
import { bindCloth } from '../../3d/src/figure-draw/cloth/binding.ts'
import { beginDeformation } from '../../3d/src/figure-draw/deform/deformers.ts'
import { stepSecondary } from '../../3d/src/figure-draw/deform/secondary.ts'
import { secondaryRows } from '../../3d/src/draw/figure.ts'
import { springbone } from '../src/chains/springbone.ts'

test('the public Keeper hair binding swings and settles when the neck turns', async () => {
  const recipe = appearance(
    JSON.parse(readFileSync(new URL('../../examples-3d/figure/public/content/keeper.json', import.meta.url), 'utf8')),
  )
  const made = await authorFigure(recipe.base, recipe, files)
  if (!made.ok) throw Error(made.problems[0]!.message)
  const model = readGlb('keeper.glb', made.value.bytes)
  if (!model.ok) throw Error(model.problems[0]!.message)
  const result = readRig(model.value, 'keeper.glb', boneNames('own'))
  if (!result.ok) throw Error(result.problems[0]!.message)
  const rig = result.value
  const particles = (model.value.source.extras as { automataCloth: FigureCloth['particles'] }).automataCloth
  const order = rig.joints.map((_, index) => index)
  const surface = {} as Geometry
  bindCloth(surface, { particles, order, rig, attributes: new Float32Array(8) })
  const prepared = { parts: [surface], rig, order, layerMask: 1 }
  const engine = createEngine(),
    renderer = fixtureRenderer(createSimulationHost())
  setSecondaryMotion(
    engine,
    springbone(
      () => 0,
      () => {},
    ),
  )
  const rest = matrices({ rig }, ['neck_01', 1, 0])
  const turned = matrices({ rig }, ['neck_01', 1, 30])
  const hair = particles.flatMap((node, index) =>
    node.kind === 'spring' && node.region === 'hair' && !node.pinned ? [index * 4] : [],
  )
  expect(hair.length).toBeGreaterThan(0)
  function draw(tick: number) {
    beginDeformation(engine, renderer, tick)
    const rows = boneRows(order, tick === 0 ? rest : turned)
    stepSecondary(renderer, prepared, 1, rows)
    const offsets = secondaryRows.get(rows)!
    expect(offsets.every(Number.isFinite)).toBe(true)
    return hair.flatMap((index) => Array.from(offsets.subarray(index, index + 3)))
  }
  const initial = draw(0)
  expect(initial.every((value) => value === 0)).toBe(true)
  expect(draw(0)).toEqual(initial)
  const first = draw(1)
  expect(draw(1)).toEqual(first)
  for (let tick = 2; tick < 90; tick++) draw(tick)
  const settled = draw(90)
  const difference = (frame: number[]) => Math.max(...frame.map((value, index) => Math.abs(value - settled[index]!)))
  expect(difference(first)).toBeGreaterThan(0.001)
  expect(difference(draw(91))).toBeLessThan(0.0001)
}, 60000)
