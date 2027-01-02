import { execFileSync } from 'node:child_process'
import { expect, test } from 'bun:test'
import { readFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { preparedProblems, soundBudgets } from './lib/prepared-content.ts'
import { prepareAsset, writePng } from '../packages/world-builder/src/index.ts'
import { writeWav } from '../packages/world-builder/src/codecs/wav.ts'
import { crate, glb } from '../packages/3d/tests/lib/glb.ts'
import { join } from 'node:path'
import { automataBase } from '../packages/base-figures/src/index.ts'
import collection from '../packages/base-figures/clips/sources/100style.json' with { type: 'json' }

const fittedClips = new Set(
  automataBase.flatMap((base) =>
    collection.clips.map(({ id }) => 'packages/base-figures/clips/' + base.id + '/' + id + '.glb'),
  ),
)
const forbidden =
  /\.(bin|glb|png|jpe?g|gif|webp|avif|svg|ico|bmp|mp3|ogg|wav|flac|m4a|aac|opus|mid|ttf|otf|woff2?|eot)$/i
const words = /(^|\/)(messages|locales|i18n|translations)\/|\.(po|xlf|ftl)$/i
const galleryLanguages = ['en', 'es', 'pt', 'ja', 'zh', 'ko']
const galleries = ['looks', 'modern']
const allowed = new Set([
  ...galleries.flatMap((game) =>
    galleryLanguages.map((language) => 'packages/examples-3d/' + game + '/messages/' + language + '.json'),
  ),
  'packages/shell/messages/en.json',
  'packages/shell/messages/es.json',
  'packages/shell/messages/pt.json',
  'packages/shell/messages/ja.json',
  'packages/shell/messages/zh.json',
  'packages/shell/messages/ko.json',
  'packages/create-automata/template/messages/en.json',
  'packages/create-automata/template-3d/messages/en.json',
  'packages/examples-3d/sectors/messages/en.json',
  'packages/examples-3d/props/messages/en.json',
  'packages/examples-3d/world/messages/en.json',
  'packages/examples-3d/camera/messages/en.json',
  'packages/examples-3d/orbit/messages/en.json',
  'packages/examples-3d/pose/messages/en.json',
  'packages/examples-3d/capsule/messages/en.json',
  'packages/examples-3d/physics/messages/en.json',
  'packages/examples-3d/troupe/messages/en.json',
  'packages/examples-3d/figure/messages/en.json',
  'packages/examples-3d/seams/messages/en.json',
  'packages/examples-3d/coplanar/messages/en.json',
  'packages/examples-3d/corners/messages/en.json',
  'packages/examples-3d/tinted-glass/messages/en.json',
])
test('each engine gallery translates every message in every supported language', () => {
  for (const game of galleries) {
    const folder = 'packages/examples-3d/' + game
    const messages = (language: string) => JSON.parse(readFileSync(folder + '/messages/' + language + '.json', 'utf8'))
    const keys = Object.keys(messages('en')).toSorted()
    const hud = JSON.parse(readFileSync(folder + '/public/screens/hud.json', 'utf8'))
    const choices = hud.items.flatMap((item: { id: string; choices?: string[] }) =>
      item.id.startsWith('engine-') ? item.choices : [],
    )
    expect(choices.toSorted()).toEqual(keys.filter((key) => /^(option|value)_/.test(key)))
    expect(JSON.parse(readFileSync(folder + '/public/automata.json', 'utf8')).languages).toEqual(galleryLanguages)
    for (const language of galleryLanguages) {
      const translated = messages(language)
      expect(Object.keys(translated).toSorted(), game + '/' + language).toEqual(keys)
      for (const key of keys) expect(translated[key], key).toMatch(/\S/)
    }
  }
})

const allowedFolders = [
  'packages/sample-3d/messages/',
  'packages/shell/compiled/',
  'packages/shell/fonts/',
  'packages/shell/tests/fixtures/test-game/',
]

const fixtures = /^packages\/3d\/tests\/fixtures\/models\/(empty|extension|old|outside|short|wrong)\.glb$/
const stockTexture = /^packages\/3d\/presets\/textures\/[a-z]+\.(colour|normal|roughness)\.png$/
const shell =
  /^packages\/shell\/tests\/fixtures\/test-game\/public\/((axe|boot|coins|loaf|ore|spark)\.png|sounds\/(music-two|music|point|wind)\.wav)$/
function contentProblems(paths: string[]): string[] {
  return paths.filter((path) => {
    if (/(^|\/)(intake|public\/built)\//.test(path)) return true
    if (!path.startsWith('packages/')) return false
    if (/\.(jpe?g|webp|mp3|ogg)$/i.test(path)) return true
    if (fittedClips.has(path) || fixtures.test(path) || shell.test(path) || stockTexture.test(path)) return false
    if (/^packages\/shell\/fonts\/[^/]+\.woff2$/.test(path)) return false
    if (
      /^packages\/(base-figures\/models|3d\/tables|(sample-3d|examples-3d\/[^/]+)\/public\/(models|textures|sounds|light))\//.test(
        path,
      )
    )
      return false
    return (
      forbidden.test(path) ||
      (words.test(path) && !allowed.has(path) && !allowedFolders.some((folder) => path.startsWith(folder)))
    )
  })
}

test('RST-84 and RST-86 only tracked, prepared content ships', () => {
  const root = join(import.meta.dir, '..')
  const paths = execFileSync('git', ['ls-files', '-z'], { cwd: root, encoding: 'utf8' }).split('\0').filter(Boolean)
  expect(contentProblems(paths).map((path) => 'Prepared: ' + path)).toEqual([])
  expect(preparedProblems(paths, (path) => readFileSync(join(root, path)))).toEqual([])
})

test('planted files are caught, and the shell words are let through', () => {
  const bad = [
    'packages/sample-3d/public/step.wav',
    'packages/3d/messages/en.json',
    'packages/examples-3d/corners/messages/fr.json',
  ]
  expect(contentProblems(['packages/sample-3d/messages/ko.json', ...bad])).toEqual(bad)
  const planted = [
    'packages/create-automata/template-3d/hero.png',
    'packages/core/src/hero.png',
    'packages/2d/sound/jump.ogg',
    'packages/tools/fonts/a.woff2',
    'packages/shell/messages/fr.json',
    'packages/create-automata/template/messages/es.json',
    'packages/shell/messages/en.json',
    'packages/shell/messages/es.json',
    'packages/create-automata/template/messages/en.json',
    'packages/create-automata/template-3d/messages/en.json',
    'packages/examples-3d/looks/messages/en.json',
    'packages/examples-3d/sectors/messages/en.json',
    'packages/examples-3d/props/messages/en.json',
    'packages/examples-3d/world/messages/en.json',
    'packages/examples-3d/camera/messages/en.json',
    'packages/examples-3d/orbit/messages/en.json',
    'packages/examples-3d/pose/messages/en.json',
    'packages/examples-3d/capsule/messages/en.json',
    'packages/examples-3d/modern/messages/en.json',
    'packages/examples-3d/physics/messages/en.json',
    'packages/examples-3d/troupe/messages/en.json',
    'packages/examples-3d/figure/messages/en.json',
    'packages/examples-3d/seams/messages/en.json',
    'packages/examples-3d/coplanar/messages/en.json',
    'packages/examples-3d/corners/messages/en.json',
    'packages/examples-3d/tinted-glass/messages/en.json',
    'packages/shell/compiled/messages/en.js',
    'packages/shell/fonts/noto-sans-latin.woff2',
    'packages/shell/messages/pt.json',
    'packages/shell/tests/fixtures/test-game/messages/en.json',
    'packages/shell/src/hero.png',
    'packages/core/src/index.ts',
  ]
  expect(contentProblems(planted)).toEqual([...planted.slice(0, 6), 'packages/shell/src/hero.png'])
})

test('RST-84 storage paths and RST-95 binary tables and light fields', () => {
  const bad = [
    'packages/game/intake/file',
    'intake/source',
    'other/public/built/output',
    'packages/game/file.glb',
    'packages/base-figures/clips/' + automataBase[0].id + '/unlisted.glb',
    'packages/game/file.bin',
    'packages/3d/presets/textures/brick.bin',
    'packages/3d/presets/textures/brick.extra.png',
    ...['jpg', 'webp', 'mp3', 'ogg'].map((ext) => 'packages/sample-3d/public/models/file.' + ext),
  ]
  expect(contentProblems(bad)).toEqual(bad)
  const folder = 'packages/examples-3d/props/public/light/'
  const bytes = Buffer.from('light')
  const manifest = {
    outputs: [{ path: 'light.bin', sha256: new Bun.CryptoHasher('sha256').update(bytes).digest('hex') }],
  }
  const paths = ['packages/3d/tables/lookup.bin', folder + 'light.bin', folder + 'manifest.json']
  expect(contentProblems(paths)).toEqual([])
  const check = () =>
    preparedProblems(paths, (path) => (path.endsWith('.json') ? Buffer.from(JSON.stringify(manifest)) : bytes))
  expect(check()).toEqual([])
  bytes[0] = 0
  expect(check()).toContain('Listed: ' + folder + 'light.bin')
})

test('RST-84 listed, stripped and cleared models, pictures and sounds', async () => {
  const cwd = mkdtempSync(join(tmpdir(), 'prepared-'))
  try {
    mkdirSync(join(cwd, 'intake'))
    const options = { origin: 'made by hand', clearance: '2026-12-20 I may ship this commercially.' }
    // A thin prop covers few pixels in each of the 16 impostor views.
    const model = crate()
    model.source.nodes[0]!.scale = [1, 0.01, 0.01]
    const samples = Float32Array.from({ length: 44100 }, (_, index) => 0.5 * Math.sin(index / 7))
    for (const [kind, file, bytes] of [
      ['prop', 'box.glb', glb(model)],
      ['albedo', 'wood.png', writePng({ width: 4, height: 4, pixels: new Uint8Array(64).fill(255) })],
      ['emitter', 'bell.wav', writeWav({ sampleRate: 44100, channels: [samples] })],
    ] as const) {
      writeFileSync(join(cwd, 'intake', file), bytes)
      // oxlint-disable-next-line no-await-in-loop -- the exports share one SOURCE.md ledger.
      await prepareAsset(cwd, { ...options, class: kind, id: kind, file: 'intake/' + file })
    }
    const files = [
      'SOURCE.md',
      ...readdirSync(join(cwd, 'public'), { recursive: true, encoding: 'utf8' })
        .filter((name) => name.includes('.'))
        .map((name) => 'public/' + name.replaceAll('\\', '/')),
    ]
    for (const root of ['packages/sample-3d/', 'packages/examples-3d/props/']) {
      const paths = files.map((name) => root + name)
      const check = (change = (data: Buffer) => data, file = 'SOURCE.md') =>
        preparedProblems(paths, (path) => {
          const data = readFileSync(join(cwd, path.slice(root.length)))
          return path === root + file ? change(data) : data
        })
      expect(check()).toEqual([])
      if (root.includes('examples')) continue
      for (const alter of [
        () => Buffer.alloc(0),
        (data: Buffer) => Buffer.from(data.toString().replaceAll(options.clearance, '')),
      ])
        expect(check(alter)).toContain('Cleared: ' + root + 'public/models/prop/manifest.json')
      for (const [path, tag] of [
        ['models/prop/model.glb', 'extras'],
        ['sounds/emitter/sound.wav', 'ID3 '],
        ['textures/albedo/albedo.albedo.png', 'tEXt'],
      ] as const) {
        const file = 'public/' + path
        const errors = check((data) => {
          if (tag === 'extras') return Buffer.from(data.toString('latin1').replace('"meshes"', '"extras"'), 'latin1')
          const chunk = Buffer.alloc(12)
          chunk.write(tag, tag === 'ID3 ' ? 0 : 4)
          const copy = Buffer.concat([data, chunk])
          if (tag === 'ID3 ') copy.writeUInt32LE(copy.length - 8, 4)
          return copy
        }, file)
        expect(errors).toContain('Stripped: ' + root + file)
        expect(errors).toContain('Listed: ' + root + file)
      }
    }
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
}, 30000)

test('RST-96 sound budgets are separate and name the largest file', () => {
  for (const [name, limit] of [
    ['sample-3d', 12000000],
    ['examples-3d/props', 2000000],
  ] as const) {
    const root = 'packages/' + name + '/public/sounds/'
    const sizes = new Map([
      [root + 'large.wav', limit],
      ['packages/examples-3d/other/public/sounds/a.wav', 1],
    ])
    expect(soundBudgets(sizes)).toEqual([])
    sizes.set(root + 'small.wav', 1)
    expect(soundBudgets(sizes)[0]).toContain(root + 'large.wav')
  }
})
