import { expect, test } from 'bun:test'
import { mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { cli, templateGame } from '../../lib/tools.ts'
import { gate } from '../../../src/export/check.ts'
import { cameras3D, orbitCamera3D } from '../../../../3d/src/scene.ts'
import { cameras } from '../../../../3d/tests/fixtures/cameras/cameras.ts'

function game(path = 'config/cameras.json') {
  const root = templateGame()
  const modules = join(root, 'node_modules/@automataframework')
  mkdirSync(modules, { recursive: true })
  symlinkSync(resolve(import.meta.dir, '../../../../3d'), join(modules, '3d'), 'junction')
  const manifest = join(root, 'public/automata.json')
  const value = JSON.parse(readFileSync(manifest, 'utf8'))
  const { id, kind } = cameras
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

test('check accepts listed cameras at the manifest path', async () => {
  const { root, file } = game('content/cameras.json')
  try {
    writeFileSync(file, JSON.stringify(cameras))
    const result = await cli(root, ['check'])
    expect(result.code, result.said).toBe(0)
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

test('a format 3 rig notes inactive presentation settings without failing check', async () => {
  const { root, file } = game()
  try {
    writeFileSync(
      file,
      JSON.stringify({
        kind: 'cameras3D',
        id: 'cameras',
        format: 3,
        body: 'OrbitFollowBody',
        aim: 'HardLookAtAim',
        extensions: ['ConfinerExtension'],
      }),
    )
    const result = await cli(root, ['check'])
    expect(result.code, result.said).toBe(0)
    expect(result.said).toContain('simulation pose unchanged')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('check connects scene cameras to paths and locates a missing rail or an extra default', async () => {
  const { root, file } = game()
  try {
    writeFileSync(file, JSON.stringify(cameras))
    const manifest = join(root, 'public/automata.json')
    const value = JSON.parse(readFileSync(manifest, 'utf8'))
    const route = {
      id: 'bridge',
      kind: 'path3D',
      format: 1,
      curve: 'straight',
      points: [0, 1].map((x) => ({ id: 'post' + x, position3D: { x, y: 1, z: 0 } })),
    }
    const camera = { mode: 'rail', default: true, rail: 'bridge' }
    const room = {
      id: 'camera-room',
      kind: 'scene3D',
      format: 2,
      objects: [{ id: 'follow', components: { camera3D: camera } }],
    }
    for (const source of [route, room]) {
      const { kind, id } = source
      const path = id + '.json'
      value.content.push({ kind, id, path })
      writeFileSync(join(root, 'public', path), JSON.stringify(source, null, 2))
    }
    writeFileSync(manifest, JSON.stringify(value, null, 2))
    const linked = await cli(root, ['check'])
    expect(linked.code, linked.said).toBe(0)
    room.objects.push({ id: 'second', components: { camera3D: { ...camera, rail: 'missing' } } })
    writeFileSync(join(root, 'public/camera-room.json'), JSON.stringify(room, null, 2))
    const result = await cli(root, ['check'])
    expect(result.code).not.toBe(0)
    expect(result.said).toContain('second default camera')
    expect(result.said).toContain('names a missing path')
    expect(result.said).toContain('camera-room.json')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})
