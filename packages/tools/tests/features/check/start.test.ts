// C7, C12 and I5 of the full integration spec, through `automata check`: a game that starts with the old `run`, a
// game's words split by area, and a flow with no state that plays the game, each named in one plain sentence.
import { expect, test } from 'bun:test'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { cli, templateGame } from '../../lib/tools.ts'

const write = (dir: string, file: string, value: unknown): void => {
  mkdirSync(join(dir, file, '..'), { recursive: true })
  writeFileSync(join(dir, file), typeof value === 'string' ? value : JSON.stringify(value, null, 2))
}
const read = (dir: string, file: string): Record<string, unknown> =>
  JSON.parse(readFileSync(join(dir, file), 'utf8')) as Record<string, unknown>

/** The starter with its own words in English and Spanish, as a game adds them: its English words keep the starter's. */
function twoLanguages(): string {
  const dir = templateGame()
  const manifest = read(dir, 'public/automata.json')
  write(dir, 'public/automata.json', { ...manifest, languages: ['en', 'es'] })
  write(dir, 'messages/en.json', { ...read(dir, 'messages/en.json'), reachedIt: 'You reached it!' })
  write(dir, 'messages/es.json', {
    howToPlay: 'Lleva el cuadrado blanco hasta el amarillo, tres veces.',
    reachedIt: '¡Llegaste!',
  })
  return dir
}

test('check: the starter as made is fine, and so is it with its own words in two languages', async () => {
  expect(await cli(templateGame(), ['check'])).toEqual({ code: 0, said: 'All good. The game is ready to play.' })
  expect(await cli(twoLanguages(), ['check'])).toEqual({ code: 0, said: 'All good. The game is ready to play.' })
})

test('C7: a game that starts with run names the file and line and says to use startGame', async () => {
  const dir = templateGame()
  write(
    dir,
    'src/main.ts',
    "import { game } from './game.ts'\nimport { run } from '@automataframework/2d'\n\nrun(game)\n",
  )
  const result = await cli(dir, ['check'])
  expect(result.code).toBe(1)
  expect(result.said).toBe(
    'src/main.ts, line 2: It starts the game with run, which games no longer use. ' +
      "Start it with startGame: import { startGame } from '@automataframework/shell', then startGame(game).",
  )
})

test('C7: a game that only draws with 2d, and never imports run, is fine', async () => {
  const dir = templateGame()
  write(dir, 'src/other.ts', "import { drawRect2D } from '@automataframework/2d'\nexport const running = drawRect2D\n")
  expect((await cli(dir, ['check'])).code).toBe(0)
})

test('C12: the same word name in two areas is refused, naming both files', async () => {
  const dir = twoLanguages()
  write(dir, 'messages/menus/en.json', { start: 'Start' })
  write(dir, 'messages/menus/es.json', { start: 'Empezar' })
  write(dir, 'messages/level-1/en.json', { boss: 'The boss', start: 'Go' })
  write(dir, 'messages/level-1/es.json', { boss: 'El jefe', start: 'Vamos' })
  const result = await cli(dir, ['check'])
  expect(result.code).toBe(1)
  expect(result.said).toBe(
    'messages/level-1/en.json, line 3: The word "start" is also in messages/menus/en.json, and only one can show. ' +
      'Give one of them another name.',
  )
})

test('C12: words split by area are read: a word from an area may be named, and Spanish follows English there', async () => {
  const dir = twoLanguages()
  write(dir, 'messages/level-1/en.json', { boss: 'The boss' })
  write(dir, 'messages/level-1/es.json', {})
  const result = await cli(dir, ['check'])
  expect(result.code).toBe(1)
  expect(result.said).toBe(
    'messages/level-1/es.json, line 1: The word "boss" is missing. ' +
      'Add "boss" to messages/level-1/es.json, saying what messages/level-1/en.json says.',
  )
})

test('C12: a language with words but not in automata.json is refused, naming the file', async () => {
  const dir = twoLanguages()
  write(dir, 'messages/fr.json', { reachedIt: 'Bravo !' })
  const result = await cli(dir, ['check'])
  expect(result.code).toBe(1)
  expect(result.said).toBe(
    'messages/fr.json, line 1: These words are in "fr", which public/automata.json does not list. ' +
      'Add "fr" to its "languages", or take the file out.',
  )
})

test('C12: a language in automata.json with no words file is refused, naming the file', async () => {
  const dir = twoLanguages()
  rmSync(join(dir, 'messages/es.json'))
  const result = await cli(dir, ['check'])
  expect(result.code).toBe(1)
  expect(result.said).toContain('messages/es.json, line 1: The words for "es" are missing or are not plain JSON.')
})

test('I5: a flow with no state that plays the game is refused in one plain sentence', async () => {
  const dir = templateGame()
  const flow = read(dir, 'public/screens/flow.json') as { screens: Record<string, unknown> }
  flow.screens.play = { screen: 'win', on: {} }
  write(dir, 'public/screens/flow.json', flow)
  const result = await cli(dir, ['check'])
  expect(result.code).toBe(1)
  expect(result.said).toBe(
    'public/screens/flow.json, line 1: No state in the flow plays the game, so it can never start. ' +
      'Give the state that plays it "play": true.',
  )
})

/** The starter with its words only in areas, none at the top of `messages/`, and a win screen that names one. */
function onlyAreas(title: string): string {
  const dir = twoLanguages()
  rmSync(join(dir, 'messages/en.json'))
  rmSync(join(dir, 'messages/es.json'))
  // The starter's menu names `howToPlay`, so the menus area holds it.
  write(dir, 'messages/menus/en.json', { start: 'Start', howToPlay: 'Walk onto the yellow square.' })
  write(dir, 'messages/menus/es.json', { start: 'Empezar', howToPlay: 'Camina hasta el cuadrado amarillo.' })
  write(dir, 'messages/level-1/en.json', { boss: 'The boss' })
  write(dir, 'messages/level-1/es.json', { boss: 'El jefe' })
  write(dir, 'public/screens/win.json', { ...read(dir, 'public/screens/win.json'), title })
  return dir
}

test('C12: words split only by area, with none at the top of messages/, are fine', async () => {
  expect(await cli(onlyAreas('boss'), ['check'])).toEqual({ code: 0, said: 'All good. The game is ready to play.' })
})

test('C12: with words only in areas, a screen that names a word no area has is still refused', async () => {
  const dir = onlyAreas('dragon')
  const lines = readFileSync(join(dir, 'public/screens/win.json'), 'utf8').split('\n')
  const line = lines.findIndex((text) => text.includes('"dragon"')) + 1
  const result = await cli(dir, ['check'])
  expect(result.code).toBe(1)
  expect(result.said).toContain('public/screens/win.json, line ' + line + ': It names the word "dragon"')
})

test('check explains the missing look once when a standalone stage asks for light', async () => {
  const dir = templateGame()
  write(dir, 'src/lamps.ts', "export const lamps = [{shading:'lit'},{shading:'lit'}]")
  const { code, said } = await cli(dir, ['check'])
  expect(code).toBe(0)
  expect(said.match(/Add lightModule2D\(\) or module3D with a look/g)).toHaveLength(1)
})

test('check explains why an occluder has no shadow without a look', async () => {
  const dir = templateGame()
  const file = 'public/content/yard.json'
  const scene = read(dir, file)
  const polygon = [
    { x: 0, y: 0 },
    { x: 8, y: 0 },
    { x: 0, y: 8 },
  ]
  write(dir, file, {
    ...scene,
    objects: [...(scene.objects as object[]), { id: 'shade', components: { occluder2D: { polygon } } }],
  })
  const { code, said } = await cli(dir, ['check'])
  expect(code).toBe(0)
  expect(said).toContain('occluder2D casts no shadow. Add lightModule2D() or module3D with a look')
})

test('the light module silences missing-light notes and explains shading inside a group', async () => {
  const dir = templateGame()
  const manifest = 'public/automata.json'
  write(dir, manifest, { ...read(dir, manifest), assets: [{ id: 'glass', kind: 'image', path: 'glass.png' }] })
  writeFileSync(join(dir, 'public/glass.png'), new Uint8Array([1]))
  const game = readFileSync(join(dir, 'src/game.ts'), 'utf8')
  write(
    dir,
    'src/game.ts',
    "import { lightModule2D } from '@automataframework/2d/light'\n" +
      game.replace('[module2D()]', "[module2D({ shading: 'lit' }), lightModule2D()]"),
  )
  const file = 'public/content/yard.json'
  const scene = read(dir, file)
  const polygon = [
    { x: 0, y: 0 },
    { x: 8, y: 0 },
    { x: 0, y: 8 },
  ]
  write(dir, file, {
    ...scene,
    objects: [
      ...(scene.objects as object[]),
      { id: 'pair', components: { group2D: {}, occluder2D: { polygon } } },
      { id: 'stand', parent: 'pair' },
      {
        id: 'vial',
        parent: 'stand',
        components: { sprite2D: { picture: 'glass', shading: 'unlit' }, groundShadow2D: {} },
      },
      { id: 'mirror', components: { sprite2D: { picture: 'glass', order: -1 }, groundShadow2D: {} } },
      { id: 'window', components: { sprite2D: { picture: 'glass' }, groundShadow2D: { order: 0 } } },
    ],
  })
  const { code, said } = await cli(dir, ['check'])
  expect(said).toContain('vial ignores groundShadow2D inside group pair. Put it on the group.')
  expect(said).toContain('mirror draws groundShadow2D over its own figure.')
  expect(said).not.toContain('window draws groundShadow2D')
  expect(said).toContain('vial ignores shading inside group pair. The group takes the shading of the stage.')
  expect(said).not.toContain('casts no shadow')
  expect(said).not.toContain('Drawing a lit sprite unlit')
  expect(code, said).toBe(0)
})

const lamp = (id: string, x: number) => ({
  id,
  position2D: { x, y: 8 },
  components: { light2D: { id, type: 'point', colour: '#ffffff', radius: 80 } },
})

test('check names the light inside a solid cell and tells the author how to keep the wall blocking', async () => {
  const dir = templateGame()
  const manifest = 'public/automata.json'
  const data = read(dir, manifest)
  write(dir, manifest, {
    ...data,
    assets: [{ id: 'stone', kind: 'image', path: 'stone.png' }],
    content: [...(data.content as object[]), { id: 'room', kind: 'tilemap2D', path: 'content/room.json' }],
  })
  writeFileSync(join(dir, 'public/stone.png'), new Uint8Array([1]))
  const game = readFileSync(join(dir, 'src/game.ts'), 'utf8')
  write(
    dir,
    'src/game.ts',
    "import { lightModule2D } from '@automataframework/2d/light'\n" +
      game.replace('[module2D()]', '[module2D(), lightModule2D()]'),
  )
  write(dir, 'public/content/room.json', {
    format: 1,
    id: 'room',
    kind: 'tilemap2D',
    tileSize: 16,
    tiles: 'stone',
    solid: { 1: 'solid', 2: 'one-way' },
    layers: [{ id: 'walls', blocks: { '0,0': [1, 2, ...Array(1022).fill(0)] } }],
  })
  const path = 'public/content/yard.json'
  const scene = read(dir, path)
  write(dir, path, {
    ...scene,
    objects: [
      ...(scene.objects as object[]),
      { id: 'walls', components: { tilemapOccluder2D: { tilemap: 'room' } } },
      lamp('torch', 8),
      lamp('plank', 24),
    ],
  })
  const { code, said } = await cli(dir, ['check'])
  expect(code, said).toBe(0)
  expect(said).toContain(
    'torch is inside a solid tile of room. That tile does not block this light. Move the light out of the tile if it should.',
  )
  expect(said).not.toContain('plank is inside')
})

test('check reports each low cap and excess in a scene without tilemaps', async () => {
  const dir = templateGame()
  const game = readFileSync(join(dir, 'src/game.ts'), 'utf8')
  write(
    dir,
    'src/game.ts',
    "import { lightModule2D } from '@automataframework/2d/light'\n" +
      game.replace('[module2D()]', '[module2D(), lightModule2D()]'),
  )
  const path = 'public/content/yard.json'
  const scene = read(dir, path)
  const polygon = [
    { x: 0, y: 0 },
    { x: 4, y: 0 },
    { x: 4, y: 4 },
    { x: 0, y: 4 },
  ]
  const walls = Array.from({ length: 33 }, (_, index) => ({
    id: 'post-' + index,
    components: { occluder2D: { polygon }, groundShadow2D: {} },
  }))
  write(dir, path, {
    ...scene,
    objects: [
      ...(scene.objects as object[]),
      ...walls,
      ...Array.from({ length: 9 }, (_, index) => lamp('lamp-' + index, index)),
    ],
  })
  const { code, said } = await cli(dir, ['check'])
  expect(code, said).toBe(0)
  for (const note of [
    'maximumLights (8) by 1',
    'maximumShadowLights (4) by 5',
    'maximumSegments (128) by 4',
    'maximumGroundShadows (32) by 1',
  ])
    expect(said).toContain('low ' + note)
})

for (const look of [true, false])
  test('check explains ignored light fields only with a look mounted (' + look + ')', async () => {
    const dir = templateGame()
    const game = readFileSync(join(dir, 'src/game.ts'), 'utf8')
    const mount = look ? ', module3D({looks:[createLook(vintage)]})' : ''
    write(
      dir,
      'src/game.ts',
      "import {lightModule2D} from '@automataframework/2d/light'\n" +
        (look
          ? "import {module3D} from '@automataframework/3d'\nimport { createLook, vintage } from '@automataframework/3d/look'\n"
          : '') +
        game.replace('[module2D()]', '[module2D(),lightModule2D()' + mount + ']'),
    )
    const path = 'public/content/yard.json'
    const scene = read(dir, path)
    const fields = [
      { type: 'ambient', id: 'sky' },
      { type: 'point', id: 'torch', radius: 50, falloff: 'linear', bands: 2 },
      { type: 'point', id: 'disc', radius: 32, falloff: 'none' },
      { type: 'point', id: 'soft', radius: 28, falloff: 'smooth' },
    ]
    write(dir, path, {
      ...scene,
      objects: [
        ...(scene.objects as object[]),
        ...fields.map((light) => ({ id: light.id, components: { light2D: { ...light, colour: '#ffffff' } } })),
      ],
    })
    const { code, said } = await cli(dir, ['check'])
    expect(code, said).toBe(0)
    for (const term of [
      'sky: the look ignores ambient',
      'torch: the look ignores bands',
      'torch: the look ignores falloff linear',
      'disc: the look ignores falloff none',
    ])
      expect(said.includes(term), said).toBe(look)
    expect(said).not.toContain('soft: the look ignores')
  })
