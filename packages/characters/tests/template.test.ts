import { projectFigure3D } from '../src/base-figure/load.ts'
import { files } from './files.ts'
import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { automataBase } from '@automataframework/base-figures'
import { humanJoints, readGlb, readSkin, readSplats } from '@automataframework/3d/scene'
import { bakeModel, bounds, packGlb, leakProblems } from '@automataframework/3d/bake'
import { readContent, writeContent } from '@automataframework/core'
import {
  appearance,
  authorFigure,
  baseFigureTemplate,
  defaultTemplate,
  defaultAppearance,
  outfit,
  validateTemplate,
  type BaseFigureTemplate,
  type BoneMap,
} from '../src/author.ts'
import { numbers } from './walk.ts'

const read = (path: string) => readFileSync(new URL('../../base-figures/' + path, import.meta.url))
for (const { id, template, asset } of automataBase) {
  test(id + ' validates the published template and measures its model', async () => {
    const figure = defaultTemplate(id)
    expect(writeContent(baseFigureTemplate, figure)).toBe(read(template).toString())
    const report = await validateTemplate(figure, read(asset.path))
    expect(report.problems).toEqual([])
    expect(report.layerLeaks.every((leak) => leak.source === 'mesh')).toBe(true)
    expect(report.measured.heightCentimetres).toBeCloseTo(figure.defaultHeightCentimetres)
    expect(report.measured.triangles).toBeGreaterThan(10000)
    expect(report.measured.faceLandmarks.front).toBeCloseTo(figure.faceLandmarks!.front, 0)
  })
}
test('only a missing project manifest allows fallback to a supplied figure', async () => {
  const { id } = automataBase[0]
  const denied = Error('Folder paths cannot cross symbolic links')
  const project = {
    ...files.project,
    read: async () => {
      throw denied
    },
  }
  await expect(projectFigure3D(project, id)).rejects.toBe(denied)
  expect(await projectFigure3D(files.project, id)).toBe(id)
})

const source = automataBase[1]
const template = defaultTemplate(source.id)
const bytes = read(source.asset.path)

test('missing, unknown and shared joints identify the part to repair', async () => {
  const { leftFoot: _foot, ...missing } = humanJoints
  const cases: [BoneMap, string][] = [
    [missing, 'missing'],
    [{ ...humanJoints, leftFoot: 'absent' }, 'unknown'],
    [{ ...humanJoints, leftFoot: humanJoints.leftHand }, 'twice'],
  ]
  await Promise.all(
    cases.map(async ([boneMap, keyword]) => {
      const report = await validateTemplate({ ...template, boneMap }, bytes)
      expect(report.ok).toBe(false)
      const problem = report.problems[0]!
      expect(problem.path).toEqual(['boneMap', 'leftFoot'])
      expect(problem.message).toContain('leftFoot')
      expect(problem.message).toContain(keyword)
      expect(problem.fix).toContain('joint')
    }),
  )
})

function modelParts() {
  const end = 20 + bytes.readUInt32LE(12)
  const data = JSON.parse(bytes.toString('utf8', 20, end))
  const binary = Buffer.from(bytes.subarray(end + 8))
  const primitive = data.meshes[0].primitives[0]
  const position = data.accessors[primitive.attributes.POSITION]
  const offset = data.bufferViews[position.bufferView].byteOffset + (position.byteOffset ?? 0)
  const points = new Float32Array(binary.buffer, binary.byteOffset + offset, position.count * 3)
  return { data, binary, position, points, indices: data.accessors[primitive.indices] }
}

function thirdTemplate() {
  const { data, binary, position, points } = modelParts()
  for (let i = 0; i < points.length; i += 3) {
    const torso = points[i + 1]! > 0.8 && points[i + 1]! < 1.32
    points[i + 2] = points[i + 2]! * (torso ? 1.12 : 1.04)
  }
  Object.assign(position, bounds(points))
  data.nodes.find((node: { name: string }) => node.name === 'head').name = 'crown'
  const body = packGlb(data, binary)
  const third: BaseFigureTemplate = {
    format: 1,
    id: 'harbour',
    kind: 'baseFigureTemplate3D',
    label: 'Harbour',
    archetype: 'custom',
    model: 'harbour-body',
    defaultHeightCentimetres: 164,
    source: template.source,
    boneMap: { ...humanJoints, head: 'crown' },
  }
  return { id: third.id, bytes: body, template: third }
}

const templates = [
  ...automataBase.map(({ id, asset }) => ({ id, template: defaultTemplate(id), bytes: read(asset.path) })),
  thirdTemplate(),
]
for (const base of templates)
  for (const name of ['four-layers', 'cape', 'hood']) {
    test(
      name + ' reports every exposed layer on ' + base.id,
      async () => {
        const file = 'fixtures/outfits/' + name + '.json'
        const checked = readContent(outfit, JSON.parse(readFileSync(new URL(file, import.meta.url), 'utf8')), { file })
        if (!checked.ok) throw Error(checked.problems[0]!.message)
        const recipe = defaultAppearance(base.template)
        recipe.outfit = checked.value.garments
        const authored = await authorFigure(base, recipe, files)
        if (!authored.ok) throw Error(authored.problems[0]!.message)
        const result = bakeModel(file, authored.value.bytes, {
          count: 48000,
          seed: 1,
          density: { face: 6, hands: 3 },
          names: { names: 'humanoid' },
          interpolateBindings: true,
        })
        if (!result.ok) throw Error(result.problems[0]!.message)
        expect(result.layerReportError).toBeUndefined()
        const leaks = result.layerLeaks!
        expect(leaks.filter((leak) => leak.source === 'mesh')).toEqual([...authored.value.layerLeaks])
        const problems = leakProblems(file, leaks, { width: 64, height: 128 })
        expect(problems).toHaveLength(leaks.length)
        const slots = new Set(recipe.outfit.map((item) => item.slot))
        for (const leak of leaks) expect(slots.has(leak.outer)).toBe(true)
        const cloud = readSplats(file, result.value)
        if (!cloud.ok) throw Error(cloud.problems[0]!.message)
        expect(cloud.value.splats[0]!.count).toBe(48000)
      },
      60000,
    )
  }

test('a third template wears the existing outfit and hair, walks and bakes bound splats', async () => {
  const { template: third, bytes: body } = thirdTemplate()
  const report = await validateTemplate(third, body)
  expect(report.problems).toEqual([])
  expect(report.measured.faceLandmarks.front).toBeGreaterThan(template.faceLandmarks!.front)
  const recipe = appearance(JSON.parse(read('../examples-3d/figure/public/content/keeper.json').toString()))
  const authored = await authorFigure(
    { id: third.id, template: third, bytes: body },
    { ...recipe, base: third.id, skin: '#cc9988' },
    files,
  )
  if (!authored.ok) throw Error(authored.problems[0]!.message)
  const mesh = authored.value.bytes
  const model = readGlb(third.id, mesh)
  if (!model.ok) throw Error(model.problems[0]!.message)
  const skin = readSkin(model.value, third.id)
  expect(skin.ok).toBe(true)
  expect(model.value.meshes.map((part) => part.extras)).toMatchObject(
    ['body', ...recipe.outfit.map((item) => item.slot), 'covered', 'hair'].map((automataSlot) => ({ automataSlot })),
  )
  const walk = numbers(mesh)
  expect(walk).toHaveLength(240)
  expect(walk.flat().every(Number.isFinite)).toBe(true)
  expect(walk[0]).not.toEqual(walk[30])
  const bake = bakeModel(third.id, mesh, {
    count: 4000,
    seed: 1,
    density: { face: 4, hands: 3 },
    names: { names: 'humanoid' },
  })
  if (!bake.ok) throw Error(bake.problems[0]!.message)
  const splats = readSplats(third.id, bake.value)
  if (!splats.ok) throw Error(splats.problems[0]!.message)
  expect(splats.value.splats[0]!.cloth).toBeDefined()
}, 60000)

test('the triangle budget is checked before fitting clothes', async () => {
  const { data, binary, indices } = modelParts()
  const view = data.bufferViews[indices.bufferView]
  const offset = view.byteOffset + (indices.byteOffset ?? 0)
  const faces = binary.subarray(offset, offset + indices.count * (indices.componentType === 5123 ? 2 : 4))
  const doubled = Buffer.concat([binary, faces, faces])
  data.buffers[0].byteLength = doubled.length
  indices.bufferView = data.bufferViews.push({ buffer: 0, byteOffset: binary.length, byteLength: faces.length * 2 }) - 1
  indices.byteOffset = 0
  indices.count *= 2
  const report = await validateTemplate(template, packGlb(data, doubled))
  expect(report.measured.triangles).toBeGreaterThan(20000)
  expect(report.problems[0]?.message).toContain('triangle budget')
})

test('a template explains licence, height, head, rest pose and skin errors', async () => {
  const wrong = { ...template, defaultHeightCentimetres: 180, faceLandmarks: { ...template.faceLandmarks!, eye: 900 } }
  const { data, binary, indices } = modelParts()
  data.nodes.find((node: { name: string }) => node.name === 'head').translation[1] += 0.03
  const readModel = readGlb('body', bytes)
  if (!readModel.ok) throw Error()
  const mesh = readModel.value.meshes[0]!
  const start = mesh.indices.findIndex(
    (vertex, index) =>
      index % 3 === 0 &&
      Math.abs(mesh.positions[vertex * 3]!) < 0.08 &&
      Math.abs(mesh.positions[vertex * 3 + 1]! - 1.1) < 0.1,
  )
  expect(start).toBeGreaterThanOrEqual(0)
  const size = indices.componentType === 5123 ? 2 : 4
  const offset = data.bufferViews[indices.bufferView].byteOffset + (indices.byteOffset ?? 0)
  binary.copyWithin(offset + start * size, offset + (start + 3) * size, offset + (start + 6) * size)
  const report = await validateTemplate(wrong, packGlb(data, binary))
  const messages = report.problems.map((problem) => problem.message).join(' ')
  for (const word of ['height', 'landmarks', 'at rest', 'open']) expect(messages).toContain(word)
  const noLicence = await validateTemplate({ ...template, source: { ...template.source, licence: ' ' } }, bytes)
  expect(noLicence.problems[0]?.path).toEqual(['source', 'licence'])
  expect((await validateTemplate(template, new Uint8Array())).ok).toBe(false)
})
