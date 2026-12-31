import { expect, test } from 'bun:test'
import { existsSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs'
import { hash } from 'node:crypto'
import { readBrief } from '../../../../src/asset-adapters/brief.ts'
import { pixellabFixture } from './fixtures/pixellab.ts'
import { game, image, paid, pick, token } from '../../../lib/adapters.ts'
import { asWritten, toolNames } from '../../../lib/tools.ts'

const target = 'art/trees/oak.png'
const meta = 'public/content/assets/oak.meta.json'
const raw = 'intake/sprites/oak.sprite.png'
const state = 'intake/.acquire/oak.sprite.json'
const clearance = ['--clearance', 'Approved for commercial use {date}.']
function list(project: ReturnType<typeof game>, path = target) {
  const manifest = JSON.parse(project.read('public/automata.json'))
  manifest.assets = [{ id: 'oak', path, kind: 'image' }]
  writeFileSync(project.path('public/automata.json'), JSON.stringify(manifest))
}

test('AA-9 a 2D game without a pack prepares a cleared sprite and passes check', async () => {
  using project = game({ pack: false })
  project.configure("{...studio,capabilities:['image']}")
  const names = await toolNames(project.cwd)
  expect(names).toEqual(expect.arrayContaining(['asset_brief', 'asset_generate', 'asset_fetch', 'asset_adapters']))
  expect(names).not.toContain('asset_budget')
  const missing = await project.run('brief', 'sprite', 'oak')
  expect(missing).toEqual({ code: 1, said: 'List oak in the assets of automata.json first.' })
  expect(existsSync(project.path('intake'))).toBe(false)
  list(project)
  const result = await project.run(
    'brief',
    'sprite',
    'oak',
    '--subject',
    'oak leaves',
    '--width',
    '16',
    '--height',
    '32',
    '--cell',
    '1',
    '--frames',
    '2',
    '--must',
    'green',
    '--mustNot',
    'snow',
  )
  expect(result.code, result.said).toBe(0)
  const data = JSON.parse(project.read('intake/briefs/oak.sprite.json'))
  expect(data).toMatchObject({
    format: 1,
    kind: 'assetBrief',
    id: 'oak',
    class: 'sprite',
    subject: 'oak leaves',
    deliver: { file: raw, format: 'png' },
    size: { width: 16, height: 32, cell: 1 },
    request: { frames: 2 },
    prepare: { file: target },
    budget: { maxColours: 256 },
  })
  expect(data.must).toContain('green')
  expect(data.mustNot).toContain('snow')
  const markdown = project.read('intake/briefs/oak.sprite.md')
  for (const text of [raw, target, 'oak leaves', 'green', 'snow', ...data.then]) expect(markdown).toContain(text)
  const repeat = ['--adapter', 'studio', '--seed', '29']
  const first = await project.run(...paid, ...repeat)
  expect(first.code, first.said).toBe(0)
  expect(first.said).toContain('--clearance')
  expect(first.said).toContain(repeat.join(' '))
  expect(readFileSync(project.path(raw))).toEqual(Buffer.from(image))
  expect(JSON.parse(project.read(state)).status).toBe('fetched')
  for (const path of ['public/' + target, meta, 'SOURCE.md']) expect(existsSync(project.path(path))).toBe(false)
  project.requests.length = 0
  const second = await project.run('generate', 'oak.sprite', ...clearance, ...repeat)
  expect(second.code, second.said).toBe(0)
  expect(project.requests).toHaveLength(0)
  expect(JSON.parse(project.read(state)).status).toBe('prepared')
  expect(existsSync(project.path('public/' + target))).toBe(true)
  expect(JSON.parse(project.read(meta)).pixelArt).toMatchObject({ origin: 'ai', rawSha256: hash('sha256', image) })
  expect(JSON.parse(project.read('SOURCE.provenance.json')).assets['oak.sprite']).toMatchObject({
    adapter: 'studio',
    rawSha256: [hash('sha256', image)],
  })
  expect(existsSync(project.path('SOURCE.md'))).toBe(false)
  const check = await asWritten(project.cwd, ['check'])
  expect(check.code, check.said).toBe(0)
})

test('stock sprites use unknown origin and later preparations preserve it', async () => {
  using project = game({ pack: false })
  project.configure("{...library,capabilities:['image']},{...studio,capabilities:['image']}")
  list(project)
  await project.brief('icon')
  const result = await project.run(...pick)
  expect(result.code, result.said).toBe(0)
  expect(JSON.parse(project.read(meta)).pixelArt.origin).toBe('unknown')
  const generated = await project.run(...paid, '--adapter', 'studio', ...clearance)
  expect(generated.code, generated.said).toBe(0)
  expect(JSON.parse(project.read(meta)).pixelArt.origin).toBe('unknown')
  expect(existsSync(project.path('SOURCE.md'))).toBe(false)
})

test.each(['sprite', 'icon', 'tileset'])(
  'tools handles %s with a pack and respects adapter preferences',
  async (kind) => {
    using project = game()
    list(project)
    await project.brief(kind)
    const brief = readBrief(project.cwd, 'oak')
    expect(brief.outputs).toEqual([{ class: kind, file: 'intake/sprites/oak.' + kind + '.png' }])
    const estimate = async (...args: string[]) => {
      const result = await project.run('generate', 'oak', '--estimate', ...args)
      expect(result.code, result.said).toBe(0)
      return JSON.parse(result.said).adapter
    }
    expect(await estimate()).toBe('pixellab')
    project.io.env.XDG_CONFIG_HOME = project.cwd
    mkdirSync(project.path('automata'))
    const user = { format: 1, prefer: { image: ['gemini-imagen'] } }
    writeFileSync(project.path('automata/adapters.json'), JSON.stringify(user), { mode: 0o600 })
    expect(await estimate()).toBe('gemini-imagen')
    project.settings({ prefer: { image: ['openai-image'] } })
    expect(await estimate()).toBe('openai-image')
    expect(await estimate('--adapter', 'pixellab')).toBe('pixellab')
    expect(project.requests).toHaveLength(0)
  },
)

test.each(['sign', 'decal', 'reference'])('the pack keeps %s and skips PixelLab', async (kind) => {
  using project = game()
  await project.brief(kind)
  project.settings({ prefer: { image: ['pixellab'] } })
  const result = await project.run('generate', 'oak', '--estimate')
  expect(JSON.parse(result.said).adapter).toBe('openai-image')
  expect(readBrief(project.cwd, 'oak').outputs[0]!.file).toBe('intake/textures/oak.' + kind + '.png')
})

test('a sprite brief cannot redirect preparation to another asset or through a link', async () => {
  using project = game({ pack: false })
  project.configure("{...studio,capabilities:['image']}")
  list(project)
  await project.brief('sprite')
  const path = project.path('intake/briefs/oak.sprite.json')
  const data = JSON.parse(project.read('intake/briefs/oak.sprite.json'))
  for (const file of ['', 'intake/oak.png', '../oak.png']) {
    writeFileSync(path, JSON.stringify({ ...data, prepare: { file } }))
    expect(() => readBrief(project.cwd, 'oak')).toThrow('Run automata asset brief again')
  }
  writeFileSync(path, JSON.stringify(data))
  list(project, 'other.png')
  const run = () => project.run(...paid, '--adapter', 'studio', ...clearance)
  expect((await run()).said).toContain('Run automata asset brief again')
  expect(existsSync(project.path('public/' + target))).toBe(false)
  list(project)
  symlinkSync(project.path('intake'), project.path('public/art'), 'junction')
  expect((await run()).said).toContain('symbolic links')
  expect(existsSync(project.path('intake/trees/oak.png'))).toBe(false)
})

test('a user price of zero reaches the default sprite adapter and prepares one frame without confirmation', async () => {
  using project = game({ pack: false })
  list(project)
  project.io.env.XDG_CONFIG_HOME = project.cwd
  project.io.env.PIXELLAB_API_KEY = token
  mkdirSync(project.path('automata'))
  const user = { format: 1, adapters: { pixellab: { perCallUsd: 0 } } }
  writeFileSync(project.path('automata/adapters.json'), JSON.stringify(user), { mode: 0o600 })
  Object.assign(project.network, pixellabFixture.routes())
  const result = await project.run('brief', 'sprite', 'oak', '--width', '32', '--height', '32')
  expect(result.code, result.said).toBe(0)
  const estimate = await project.run('generate', 'oak', '--estimate')
  expect(JSON.parse(estimate.said)).toMatchObject({ adapter: 'pixellab', estimateUsd: 0 })
  expect(project.requests).toHaveLength(0)
  const generated = await project.run('generate', 'oak', ...clearance)
  expect(generated.code, generated.said).toBe(0)
  expect(project.requests).toHaveLength(1)
  expect(await project.requests[0]!.json()).toMatchObject({ image_size: { width: 32, height: 32 } })
  expect(project.read(state)).not.toContain(token)
  expect(JSON.parse(project.read(state))).toMatchObject({ status: 'prepared', provenance: { costUsd: 0 } })
})
