import { expect, test } from 'bun:test'
import { mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { cli, templateGame } from '../../lib/tools.ts'
import { gate } from '../../../src/features/commands/check.ts'
import { cameras3D, orbitCamera3D } from '../../../../3d/src/scene.ts'
import { cameras } from '../../../../3d/tests/fixtures/cameras/cameras.ts'
import { threeCameras } from '../../../../3d/tests/fixtures/three-cameras/scene.ts'

function game(path = 'config/cameras.json', { id, kind }: { id: string; kind: string } = cameras) {
  const root = templateGame()
  const modules = join(root, 'node_modules/@automataframework')
  mkdirSync(modules, { recursive: true })
  symlinkSync(resolve(import.meta.dir, '../../../../3d'), join(modules, '3d'), 'dir')
  const manifest = join(root, 'public/automata.json')
  const value = JSON.parse(readFileSync(manifest, 'utf8'))
  value.content.push({ id, kind, path })
  writeFileSync(manifest, JSON.stringify(value, null, 2))
  return { root, path, file: join(root, 'public', path), id, kind }
}
test('automata check accepts a camera file in public/config', async () => {
  const { root, file } = game()
  try {
    writeFileSync(file, JSON.stringify(cameras))
    const result = await cli(root, ['check'])
    expect(result.code, result.said).toBe(0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('check sends misplaced camera settings back to public/config', async () => {
  const { root, file } = game('content/cameras.json')
  try {
    writeFileSync(file, JSON.stringify(cameras))
    const result = await cli(root, ['check'])
    expect(result.code).toBe(1)
    expect(result.said).toContain('Move it to public/config/cameras.json')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

for (const [block, field, value] of [
  ['orbit', 'distance', 0],
  ['orbit', 'distance', -1],
  ['orbit', 'distance', '5'],
  ['orbit', 'unknown', 1],
  ['orbit', 'turnSpeed', -1],
  ['orbit', 'pitch', 95],
  ['orbit', 'fieldOfView', 200],
  ['orbit', 'pitch', 90],
  ['orbit', 'yaw', -181],
  ['orbit', 'turnSpeed', 21],
  ['orbit', 'fieldOfView', 121],
  ['shoulder', 'fieldOfView', 9],
  ['shoulder', 'tiers', { middle: 6 }],
  ['look', 'deadZone', 1],
  ['look', 'mouseSpeed', -1],
  ['photo', 'radius', 0],
  ['blend', 'seconds', 0],
  ['aimHelp', 'unknown', 3],
] as const) {
  test(`check and code agree on the line and error for ${block}.${field} = ${JSON.stringify(value)}`, async () => {
    const { root, path, file, id, kind } = game()
    try {
      const data = { format: 1, id, kind, [block]: { [field]: value } }
      const text = JSON.stringify(data, null, 2)
      writeFileSync(file, text)
      const { problems } = await gate(root)
      expect(problems).toHaveLength(1)
      const line = text.split('\n').findIndex((row) => row.includes('"' + field + '"')) + 1
      expect(problems[0]).toMatchObject({ file: 'public/' + path, line })
      expect(problems[0]!.message).toContain(field)
      if (block === 'orbit') expect(() => orbitCamera3D(data[block])).toThrow(problems[0]!.message)
      expect(() => cameras3D(data)).toThrow(problems[0]!.message)
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
}
const yard = { camera3D: { mode: 'shoulder', default: true } }
for (const [name, components, field] of [
  ['short rail', [{ rail3D: { points3D: [{ x: 0, y: 0, z: 0 }] } }], 'points3D'],
  ['missing rail', [yard, { camera3D: { mode: 'rail', rail: 'yard' } }], 'rail'],
  ['two defaults', [yard, { camera3D: { mode: 'orbit', default: true } }], 'default'],
  ['no default', [{ camera3D: { mode: 'orbit' } }], 'mode'],
  ['no rail name', [{ camera3D: { mode: 'rail', default: true } }], 'mode'],
  ['zero radius', [{ aimTarget3D: { radius: 0 } }], 'radius'],
] as const) {
  test('CAM-114 check locates and explains ' + name, async () => {
    const { root, file, path } = game('content/three-cameras.json', threeCameras)
    try {
      const objects = components.map((value, index) => ({ id: index ? 'hall' : 'yard', components: value }))
      const source = JSON.stringify({ ...threeCameras, objects }, null, 2)
      writeFileSync(file, source)
      const { problems } = await gate(root)
      const line = source.split('\n').findLastIndex((row) => row.includes('"' + field + '":')) + 1
      expect(problems).toHaveLength(1)
      expect(problems[0]).toMatchObject({ file: 'public/' + path, line })
      expect(problems[0]!.fix.length).toBeGreaterThan(0)
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
}
test('CAM-116 check accepts all three camera components together', async () => {
  const { root, file } = game('content/three-cameras.json', threeCameras)
  try {
    writeFileSync(file, JSON.stringify(threeCameras))
    const result = await cli(root, ['check'])
    expect(result.code, result.said).toBe(0)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
