import { expect, test } from 'bun:test'
import { unlinkSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { cli, templateGame } from '../../lib/tools.ts'

const link = '<link rel="manifest" href="./manifest.webmanifest">'
const apple = '<meta name="apple-mobile-web-app-capable" content="yes">'
const tags = `${link}\n${apple}`
const web = 'public/manifest.webmanifest'
const ready = { code: 0, said: 'All good. The game is ready to play.' }

async function check(settings: object, head: string | null = '', manifest?: string) {
  const folder = templateGame()
  const game = join(folder, 'public/automata.json')
  const original = JSON.parse(readFileSync(game, 'utf8')) as object
  writeFileSync(game, JSON.stringify({ ...settings, ...original }, null, 2))
  const page = join(folder, 'index.html')
  if (head === null) unlinkSync(page)
  else if (head) writeFileSync(page, readFileSync(page, 'utf8').replace('<head>', `<head>\n${head}`))
  if (manifest !== undefined) writeFileSync(join(folder, web), manifest)
  return cli(folder, ['check'])
}

test('G47: check names both invalid screen settings with their lines and choices', async () => {
  expect(await check({ orientations: 'wide', fullscreen: 'yes' })).toEqual({
    code: 1,
    said:
      'public/automata.json, line 2: "orientations" should be "landscape", "portrait" or "both", not "wide".\n' +
      'public/automata.json, line 3: "fullscreen" should be "required" or "optional", not "yes".',
  })
})

test('G48: the starter needs no Home Screen files', async () => {
  expect(await cli(templateGame(), ['check'])).toEqual(ready)
})

test('G48: check gives the missing Home Screen lines for either setting', async () => {
  const result = await check({ orientations: 'portrait' })
  expect(result.code).toBe(1)
  expect(result.said).toContain('index.html, line 7:')
  expect(result.said).toContain(tags)
  expect(result.said).toContain(`${web}, line 1:`)
  expect(result.said).toContain('"display": "fullscreen"')
  expect(result.said).toContain('"orientation": "portrait"')
  const full = await check({ fullscreen: 'required' }, `<!-- ${tags} -->\n<script>const text = '${link}'</script>`)
  expect(full.code).toBe(1)
  expect(full.said).toContain(tags)
  expect(full.said).toContain('"orientation": "any"')
})

test('G48: explicit defaults need tags and accept any orientation', async () => {
  const manifest = '{"display":"fullscreen","orientation":"any"}'
  expect(await check({ orientations: 'both' }, tags, manifest)).toEqual(ready)
  const result = await check({ fullscreen: 'optional' }, link, manifest)
  expect(result.code).toBe(1)
  expect(result.said).toContain('index.html, line 8:')
  expect(result.said).toContain(apple)
  expect(result.said).not.toContain(link)
})

test('G48: check accepts matching settings across lines and in either attribute order', async () => {
  const head =
    "<META content='yes' name='apple-mobile-web-app-capable' />\n<link href='/manifest.webmanifest'\n rel=manifest>"
  expect(
    await check(
      { orientations: 'landscape', fullscreen: 'required' },
      head,
      '{"name":"Game","orientation":"landscape","display":"fullscreen"}',
    ),
  ).toEqual(ready)
})

test('G48: check points to each leftover tag and file when both settings go', async () => {
  const result = await check({}, tags, '{"display":"fullscreen","orientation":"portrait"}')
  expect(result.code).toBe(1)
  expect(result.said).toContain(`index.html, line 4: No Home Screen settings in automata.json. Remove ${link}`)
  expect(result.said).toContain(`index.html, line 5: No Home Screen settings in automata.json. Remove ${apple}`)
  expect(result.said).toContain(`${web}, line 1: No Home Screen settings in automata.json. Remove ${web}.`)
})

test('G48: check locates mismatched orientation and display with replacements', async () => {
  const result = await check(
    { orientations: 'portrait' },
    tags,
    '{\n"display":"browser",\n"orientation":"landscape"\n}',
  )
  expect(result.code).toBe(1)
  expect(result.said).toContain(`${web}, line 2:`)
  expect(result.said).toContain('"display": "fullscreen"')
  expect(result.said).toContain(`${web}, line 3:`)
  expect(result.said).toContain('"orientation": "portrait"')
})

test('G48: check identifies broken tags and unreadable web manifest JSON', async () => {
  const result = await check(
    { fullscreen: 'required' },
    tags.replace('./manifest', './other').replace('yes', 'no'),
    '{\n?',
  )
  expect(result.code).toBe(1)
  expect(result.said).toContain('index.html, line 4:')
  expect(result.said).toContain(link)
  expect(result.said).toContain('index.html, line 5:')
  expect(result.said).toContain(apple)
  expect(result.said).toContain(`${web}, line 2:`)
  expect(result.said).toContain('"orientation": "any"')
})

test('G48: check requires both web manifest settings even when both page tags are present', async () => {
  const result = await check({ fullscreen: 'required' }, tags, '{}')
  expect(result.code).toBe(1)
  expect(result.said).toContain(
    `${web}, line 1: The Home Screen "display" does not match the game. Set "display": "fullscreen".`,
  )
  expect(result.said).toContain(
    `${web}, line 1: The Home Screen "orientation" does not match the game. Set "orientation": "any".`,
  )
  expect(result.said).not.toContain('index.html')
})

test('G48: leftover detection stops at the end of the head', async () => {
  expect(await check({}, `</head><body>${tags}`)).toEqual(ready)
})

test('G48: a missing page is distinct from a missing tag', async () => {
  const result = await check({ fullscreen: 'required' }, null)
  expect(result.said).toContain('index.html, line 1: The game page is missing.')
  expect(result.said).not.toContain('The page needs Home Screen tags.')
})
