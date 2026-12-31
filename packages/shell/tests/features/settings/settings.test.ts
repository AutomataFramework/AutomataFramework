import { expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { type Asks, createSettings, fitsSetting, levelStyle } from '../../../src/settings/settings.ts'
import { settingNames } from '../../../src/formats/screen-schemas.ts'

const memory = (start: Record<string, string> = {}) => {
  const data = new Map(Object.entries(start))
  return {
    get: (k: string) => data.get(k) ?? null,
    set: (k: string, v: string) => void data.set(k, v),
    remove: (k: string) => void data.delete(k),
    data,
  }
}
const asks = (more: Partial<Asks> = {}): Asks => ({
  languages: [],
  lessMotion: false,
  moreContrast: false,
  fontPx: 16,
  ...more,
})
const one = [{ keys: { jump: ['Space'] }, pad: { jump: ['button:0'] }, tap: [] }]

test('a first visit takes the browser language when the game has it, else the game first language', () => {
  expect(createSettings(memory(), 'g', ['en', 'es'], asks({ languages: ['es-MX'] })).get('language')).toBe('es')
  expect(createSettings(memory(), 'g', ['en', 'es'], asks({ languages: ['fr-FR'] })).get('language')).toBe('en')
})

test('a first visit follows the device: less motion is level 2, more contrast level 1, a big font Bigger text', () => {
  const plain = createSettings(memory(), 'g', ['en'], asks()).all()
  expect([plain.motion, plain.contrast, plain.textSize]).toEqual([0, 0, 0])
  expect(createSettings(memory(), 'g', ['en'], asks({ lessMotion: true })).get('motion')).toBe(2)
  expect(createSettings(memory(), 'g', ['en'], asks({ moreContrast: true })).get('contrast')).toBe(1)
  expect(createSettings(memory(), 'g', ['en'], asks({ fontPx: 18 })).get('textSize')).toBe(1)
  expect(createSettings(memory(), 'g', ['en'], asks({ fontPx: 24 })).get('textSize')).toBe(2)
  // What the player chose wins over the device on a later visit.
  const store = memory()
  createSettings(store, 'g', ['en'], asks({ lessMotion: true })).set('motion', 0)
  expect(createSettings(store, 'g', ['en'], asks({ lessMotion: true })).get('motion')).toBe(0)
})

test('the minimap follows the game until a valid heading override is saved', () => {
  const store = memory()
  const load = () => createSettings(store, 'g', ['en'], asks())
  expect(load().get('minimapHeading')).toBe(0)
  for (const choice of [2, 1, 0] as const) {
    load().set('minimapHeading', choice)
    expect(load().get('minimapHeading')).toBe(choice)
  }
  for (const value of [-1, 3, 1.5, '2']) {
    store.set('automata:g:settings', JSON.stringify({ minimapHeading: value }))
    expect(load().get('minimapHeading')).toBe(0)
  }
})

test('a change is kept under the game id and comes back next visit', () => {
  const store = memory()
  createSettings(store, 'g', ['en'], asks()).set('textSize', 2)
  expect(store.data.has('automata:g:settings')).toBe(true)
  expect(createSettings(store, 'g', ['en'], asks()).get('textSize')).toBe(2)
})

test('a value of the wrong kind, a level out of range, a language the game lacks or broken text is thrown away', () => {
  const wrong = memory({
    'automata:g:settings': JSON.stringify({ textSize: 'big', contrast: 7, language: 'xx', mute: true, touch: [{}] }),
  })
  const settings = createSettings(wrong, 'g', ['en'], asks())
  expect(settings.get('textSize')).toBe(0)
  expect(settings.get('contrast')).toBe(0)
  expect(settings.get('language')).toBe('en')
  expect(settings.get('mute')).toBe(true)
  expect(settings.get('touch')).toEqual([])
  expect(createSettings(memory({ 'automata:g:settings': '{nope' }), 'g', ['en'], asks()).get('master')).toBe(80)
  // The cut biggest text step, kept from before, comes back as the biggest step there is now.
  expect(createSettings(memory({ 'automata:g:settings': '{"textSize":3}' }), 'g', ['en'], asks()).get('textSize')).toBe(
    2,
  )
  expect(fitsSetting('textSize', 3)).toBe(false)
})

test('a touch place is kept from a corner of the safe box; one kept as shares of the stage is dropped (criterion 10)', () => {
  const place = { from: 'right', across: 62, up: 51, size: 1.25 }
  expect(fitsSetting('touch', [place, { ...place, from: 'left', across: 0 }])).toBe(true)
  for (const wrong of [
    { x: 0.2, y: 0.8, size: 1 },
    { ...place, from: 'top' },
    { ...place, up: -1 },
    { ...place, across: Number.NaN },
  ])
    expect(fitsSetting('touch', [wrong])).toBe(false)
  const kept = memory({ 'automata:g:settings': JSON.stringify({ touch: [{ x: 0.2, y: 0.8, size: 1 }] }) })
  expect(createSettings(kept, 'g', ['en'], asks()).get('touch')).toEqual([])
})

test('bindings start as the controls file says, keep a remap, and are thrown away when the players changed', () => {
  const store = memory()
  const first = createSettings(store, 'g', ['en'], asks(), one)
  expect(first.get('bindings')).toEqual(one)
  first.set('bindings', [{ ...one[0]!, keys: { jump: ['KeyJ'] } }])
  expect(createSettings(store, 'g', ['en'], asks(), one).get('bindings')[0]?.keys.jump).toEqual(['KeyJ'])
  expect(createSettings(store, 'g', ['en'], asks(), [...one, ...one]).get('bindings')).toHaveLength(2)
  expect(createSettings(store, 'g', ['en'], asks(), [...one, ...one]).get('bindings')[0]?.keys.jump).toEqual(['Space'])
})

test('loading controls publishes defaults without changing an earlier settings snapshot', () => {
  const store = memory()
  const settings = createSettings(store, 'g', ['en'], asks())
  const before = settings.all()
  const counts: number[] = []
  const stop = settings.subscribe(({ bindings }) => counts.push(bindings.length))
  settings.configureControls(one, () => undefined, [])
  stop()
  expect(counts).toEqual([0, 1])
  expect(before.bindings).toEqual([])
  expect(settings.get('bindings')).toEqual(one)
  expect(store.data.has('automata:g:settings')).toBe(false)
  settings.set('master', 10)
  expect(createSettings(store, 'g', ['en'], asks(), one).get('master')).toBe(10)
})

test('listeners hear changes, and a browser that will not keep them still holds them for the visit', () => {
  const store = {
    get: () => null,
    remove: () => undefined,
    set: () => {
      throw new Error('full')
    },
  }
  const settings = createSettings(store, 'g', ['en'], asks())
  const heard: number[] = []
  settings.subscribe((s) => heard.push(s.master))
  settings.set('master', 10)
  expect(heard).toEqual([80, 10])
  expect(settings.get('master')).toBe(10)
})

test('each level is one class and one number on the shell root; the top contrast level uses the plain font', () => {
  expect(levelStyle({ textSize: 0, contrast: 0, motion: 0 })).toEqual({
    classes: 'text-0 contrast-0 motion-0',
    vars: '--ts:1;--mo:1',
  })
  expect(levelStyle({ textSize: 2, contrast: 1, motion: 1 }).vars).toBe('--ts:1.3;--mo:0.4')
  // Bigger text tops out at 2: its biggest step broke the layout, so it was cut, and text alone never switches font.
  expect(levelStyle({ textSize: 2, contrast: 0, motion: 2 })).toEqual({
    classes: 'text-2 contrast-0 motion-2',
    vars: '--ts:1.3;--mo:0',
  })
  expect(levelStyle({ textSize: 0, contrast: 2, motion: 0 }).classes).toContain('plain')
  // Dyslexia-friendly letters are one more class, which the shell's root reads after the plain font.
  expect(levelStyle({ textSize: 0, contrast: 2, motion: 0, readableFont: true }).classes).toBe(
    'text-0 contrast-2 motion-0 plain readable',
  )
  expect(levelStyle({ textSize: 0, contrast: 0, motion: 0, readableFont: false }).classes).not.toContain('readable')
})

test('the palette and the letters switch start off, are kept, and a stored value that does not fit is thrown away', () => {
  const store = memory()
  const settings = createSettings(store, 'g', ['en'], asks())
  expect([settings.get('palette'), settings.get('readableFont')]).toEqual([0, false])
  settings.set('palette', 3)
  settings.set('readableFont', true)
  const again = createSettings(store, 'g', ['en'], asks())
  expect([again.get('palette'), again.get('readableFont')]).toEqual([3, true])
  const odd = createSettings(
    memory({ 'automata:g:settings': '{"palette":4,"readableFont":"yes"}' }),
    'g',
    ['en'],
    asks(),
  )
  expect([odd.get('palette'), odd.get('readableFont')]).toEqual([0, false])
})

test('every setting a screen file may name is a key of Settings', () => {
  const keys = Object.keys(createSettings(memory(), 'g', ['en'], asks()).all())
  for (const name of settingNames) expect(keys).toContain(name)
})

test('settings written by the shell before Nano Stores (main ea60b9d) read back the same, under the same key', () => {
  // Written by main's createSettings, which kept its own listeners and wrote the whole object as JSON.
  const fromMain =
    '{"language":"es","master":80,"music":60,"effects":80,"mute":true,"textSize":2,"contrast":0,"motion":1,"bindings":[{"keys":{"jump":["KeyJ"]},"pad":{"jump":["button:3"]},"tap":["jump"]}],"touch":[{"x":0.2,"y":0.8,"size":1.25}],"frameCounter":false}'
  const store = memory({ 'automata:g:settings': fromMain })
  const settings = createSettings(store, 'g', ['en', 'es'], asks(), one)
  // Every value kept reads back the same; the settings added since start as a first visit has them, and the bindings
  // from before the mouse take the controls file's mouse inputs (none here).
  const old = JSON.parse(fromMain) as Record<string, unknown> & { bindings: object[] }
  // A player who has settings already chose a language (or kept the device's), so it is not asked again.
  const added = {
    difficulty: '',
    playerOrder: [0, 1, 2, 3],
    hudMode: 0,
    minimapHeading: 0,
    shakeStrength: 100,
    hitFlash: true,
    rumbleStrength: 100,
    saveGameOnly: false,
    graphics: 0,
    buzz: true,
    languagePicked: true,
    languageBefore: '',
    flashSeen: false,
    gpuNoted: false,
    narrate: false,
    narrateGame: false,
    subtitles: true,
    subtitleSize: 1,
    subtitleBackground: 1,
    soundMarks: false,
    captions: false,
    soundCues: false,
    presets: [],
    presetKept: {},
    layout: '',
    touchOpacity: 100,
    gameSpeed: 100,
    palette: 0,
    readableFont: false,
    background: 70,
  }
  // The touch place kept as shares of the stage is dropped: places are measured from the safe box's corners now.
  const now = {
    ...old,
    ...added,
    touch: [],
    bindings: old.bindings.map((own) => Object.assign(structuredClone(own), { mouse: {} })),
  }
  expect(settings.all() as unknown).toEqual(now)
  settings.set('master', 50)
  expect(JSON.parse(store.data.get('automata:g:settings') ?? '')).toEqual({ ...now, master: 50 })
})

const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(join(dir, e.name)) : [join(dir, e.name)],
  )

test('no package source file imports svelte/store', () => {
  const root = join(import.meta.dir, '../../../..')
  const using = ['core', '2d', 'shell', 'tools', 'art', 'create-automata']
    .flatMap((name) => files(join(root, name, 'src')))
    .filter((file) => readFileSync(file, 'utf8').includes('svelte/store'))
  expect(using).toEqual([])
})

test('Graphics reads legacy numbers and named levels, with Auto for an unknown setting', () => {
  expect(createSettings(memory(), 'g', ['en'], asks()).get('graphics')).toBe(0)
  const stored = (graphics: unknown) =>
    createSettings(memory({ 'automata:g:settings': JSON.stringify({ graphics }) }), 'g', ['en'], asks()).get('graphics')
  expect([stored(1), stored(2), stored(3)]).toEqual(['low', 'medium', 'high'])
  expect(stored(4)).toBe(0)
  expect(stored(1.5)).toBe(0)
  expect(stored('high')).toBe('high')
  expect(stored('ultra')).toBe('ultra')
  expect(stored('unknown')).toBe(0)
})

test('Buzz is on at first and keeps a change', () => {
  const store = memory()
  expect(createSettings(store, 'g', ['en'], asks()).get('buzz')).toBe(true)
  createSettings(store, 'g', ['en'], asks()).set('buzz', false)
  expect(createSettings(store, 'g', ['en'], asks()).get('buzz')).toBe(false)
})

test('a first visit has not picked a language or seen the flashing-lights warning; both marks are kept', () => {
  const store = memory()
  const first = createSettings(store, 'g', ['en', 'es'], asks())
  expect([first.get('languagePicked'), first.get('flashSeen')]).toEqual([false, false])
  first.set('languagePicked', true)
  first.set('flashSeen', true)
  const next = createSettings(store, 'g', ['en', 'es'], asks())
  expect([next.get('languagePicked'), next.get('flashSeen')]).toEqual([true, true])
  const wrong = memory({ 'automata:g:settings': JSON.stringify({ languagePicked: 'yes', flashSeen: 1 }) })
  expect(createSettings(wrong, 'g', ['en'], asks()).get('flashSeen')).toBe(false)
})

test('read aloud, sounds as words, sound cues and the presets start off, and are kept', () => {
  const store = memory()
  const first = createSettings(store, 'g', ['en'], asks())
  expect([first.get('narrate'), first.get('captions'), first.get('soundCues'), first.get('presets')]).toEqual([
    false,
    false,
    false,
    [],
  ])
  first.set('narrate', true)
  first.set('presets', ['seeing'])
  const again = createSettings(store, 'g', ['en'], asks())
  expect([again.get('narrate'), again.get('presets')]).toEqual([true, ['seeing']])
  expect(again.starting().narrate).toBe(false)
})

test('a preset the shell does not know is thrown away', () => {
  const store = memory({ 'automata:g:settings': JSON.stringify({ presets: ['seeing', 'flying'] }) })
  expect(createSettings(store, 'g', ['en'], asks()).get('presets')).toEqual([])
})

test('bindings kept from before the mouse get the controls file mouse inputs, and keep their own keys', () => {
  const withMouse = [{ ...one[0]!, mouse: { jump: ['click:right'] } }]
  const store = memory({
    'automata:g:settings': JSON.stringify({ bindings: [{ ...one[0], keys: { jump: ['KeyJ'] } }] }),
  })
  const kept = createSettings(store, 'g', ['en'], asks(), withMouse).get('bindings')
  expect(kept[0]?.keys.jump).toEqual(['KeyJ'])
  expect(kept[0]?.mouse).toEqual({ jump: ['click:right'] })
})

// Step 4: the layout in use, how much the on-screen buttons show, and early times kept in the bindings.
const layoutsOf = (id: string) =>
  id === 'letters'
    ? [{ keys: { jump: ['KeyJ'] }, pad: { jump: ['button:0'] }, tap: [], early: { jump: 12 } }]
    : id === 'normal' || id === ''
      ? one
      : undefined

test('"how the controls came" is the layout in use: the first until another is used', () => {
  const settings = createSettings(memory(), 'g', ['en'], asks(), one, layoutsOf)
  expect(settings.get('layout')).toBe('')
  expect(settings.defaultBindings()).toEqual(one)
  settings.set('layout', 'letters')
  expect(settings.defaultBindings()[0]?.keys.jump).toEqual(['KeyJ'])
  // A layout the file no longer has is the file's own.
  settings.set('layout', 'gone')
  expect(settings.defaultBindings()).toEqual(one)
})

test('the layout and how much the buttons show are kept, and a bad stored value is thrown away', () => {
  const store = memory()
  const settings = createSettings(store, 'g', ['en'], asks(), one, layoutsOf)
  expect(settings.get('touchOpacity')).toBe(100)
  settings.set('layout', 'letters')
  settings.set('touchOpacity', 40)
  const again = createSettings(store, 'g', ['en'], asks(), one, layoutsOf)
  expect([again.get('layout'), again.get('touchOpacity')]).toEqual(['letters', 40])
  expect(fitsSetting('touchOpacity', 29)).toBe(false)
  expect(fitsSetting('touchOpacity', 101)).toBe(false)
  expect(fitsSetting('layout', 3)).toBe(false)
})

test('stored early times are whole ticks from 0 to 30; anything else throws the bindings away', () => {
  const good = [{ ...one[0], early: { jump: 12 } }]
  expect(fitsSetting('bindings', good)).toBe(true)
  expect(fitsSetting('bindings', [{ ...one[0], early: { jump: 31 } }])).toBe(false)
  expect(fitsSetting('bindings', [{ ...one[0], early: { jump: 1.5 } }])).toBe(false)
  expect(fitsSetting('bindings', [{ ...one[0], early: { jump: -1 } }])).toBe(false)
  expect(fitsSetting('bindings', [{ ...one[0], early: 'soon' }])).toBe(false)
})

test('Background sound starts at 70, keeps 0 and 100, and throws away 101 and "loud"; a screen file may name it', () => {
  const store = memory()
  const settings = createSettings(store, 'g', ['en'], asks(), one)
  expect(settings.get('background')).toBe(70)
  settings.set('background', 0)
  expect(createSettings(store, 'g', ['en'], asks(), one).get('background')).toBe(0)
  settings.set('background', 100)
  expect(createSettings(store, 'g', ['en'], asks(), one).get('background')).toBe(100)
  expect(fitsSetting('background', 101)).toBe(false)
  expect(fitsSetting('background', 'loud')).toBe(false)
  const kept = memory({ 'automata:g:settings': '{"background":101}' })
  expect(createSettings(kept, 'g', ['en'], asks(), one).get('background')).toBe(70)
  expect(settingNames).toContain('background')
})

test('languageBefore starts empty, keeps a listed language, and drops one the game does not list at start', () => {
  const store = memory()
  const settings = createSettings(store, 'g', ['en', 'es'], asks())
  expect(settings.get('languageBefore')).toBe('')
  settings.set('languageBefore', 'es')
  expect(createSettings(store, 'g', ['en', 'es'], asks()).get('languageBefore')).toBe('es')
  expect(createSettings(store, 'g', ['en'], asks()).get('languageBefore')).toBe('')
  expect(fitsSetting('languageBefore', 3)).toBe(false)
  expect(settingNames).not.toContain('languageBefore')
})

test('Game speed starts at 100, keeps 50 to 100 in tens across visits, and reads 55 and "fast" as 100', () => {
  const store = memory()
  const settings = createSettings(store, 'g', ['en'], asks(), one)
  expect(settings.get('gameSpeed')).toBe(100)
  settings.set('gameSpeed', 70)
  expect(createSettings(store, 'g', ['en'], asks(), one).get('gameSpeed')).toBe(70)
  settings.set('gameSpeed', 50)
  expect(createSettings(store, 'g', ['en'], asks(), one).get('gameSpeed')).toBe(50)
  for (const odd of ['55', '"fast"', '"70"', '40', '110', '0']) {
    const kept = memory({ 'automata:g:settings': `{"gameSpeed":${odd}}` })
    expect(createSettings(kept, 'g', ['en'], asks(), one).get('gameSpeed')).toBe(100)
  }
  expect(settingNames).toContain('gameSpeed')
})

test('feedback defaults survive old settings and only slider steps in range are kept', () => {
  const settings = createSettings(memory(), 'g', ['en'], asks()).all()
  expect([settings.shakeStrength, settings.hitFlash, settings.rumbleStrength]).toEqual([100, true, 100])
  expect(fitsSetting('shakeStrength', 200)).toBe(true)
  expect(fitsSetting('shakeStrength', 210)).toBe(false)
  expect(fitsSetting('rumbleStrength', 110)).toBe(false)
  expect(fitsSetting('rumbleStrength', 5)).toBe(false)
  expect(fitsSetting('hitFlash', 1)).toBe(false)
})

test('G25: each player keeps their own up and down keys when Move becomes vertical', () => {
  const bindings = [
    ['KeyA', 'KeyD', 'KeyW', 'KeyS'],
    ['KeyJ', 'KeyL', 'KeyI', 'KeyK'],
  ].map((move) => ({ keys: { move }, pad: {}, tap: [] }))
  const store = memory({ 'automata:g:settings': JSON.stringify({ bindings }) })
  const settings = createSettings(store, 'g', ['en'], asks(), bindings, undefined, [
    { id: 'move', label: 'move', kind: 'stick', axis: 'vertical', keys: [], pad: [] },
  ])
  expect(settings.get('bindings').map((player) => player.keys.move)).toEqual([
    ['KeyW', 'KeyS'],
    ['KeyI', 'KeyK'],
  ])
})

test('H10: HUD mode starts dynamic and stays on after reload', () => {
  const store = memory()
  const load = () => createSettings(store, 'g', ['en'], asks())
  expect(load().get('hudMode')).toBe(0)
  load().set('hudMode', 1)
  expect(load().get('hudMode')).toBe(1)
  expect(fitsSetting('hudMode', 2)).toBe(false)
})

test('C52 C55: game speech inherits a legacy preference until explicitly disabled', () => {
  const store = memory({ 'automata:g:settings': JSON.stringify({ narrate: true }) })
  const read = () => createSettings(store, 'g', ['en'], asks())
  expect(read().all()).toMatchObject({ narrateGame: true, subtitles: true, subtitleSize: 1, subtitleBackground: 1 })
  read().set('narrateGame', false)
  expect(read().all()).toMatchObject({ narrate: true, narrateGame: false })
})
