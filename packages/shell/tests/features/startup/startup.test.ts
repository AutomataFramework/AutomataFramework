import { expect, test } from 'bun:test'
import { atom } from 'nanostores'
import {
  askFlashing,
  askLanguage,
  runSteps,
  tellSlowDevice,
  waitSideways,
} from '../../../src/features/startup/startup.ts'

const settingsWith = (start: { languagePicked: boolean; flashSeen: boolean; gpuNoted?: boolean }) => {
  const all = { gpuNoted: false, ...start }
  return {
    get: <Key extends keyof typeof all>(name: Key) => all[name],
    set: <Key extends keyof typeof all>(name: Key, value: (typeof all)[Key]) => void (all[name] = value),
    all,
  }
}

test('the steps run in order, each only when needed, one at a time', async () => {
  const done: string[] = []
  const step = (name: string, needed: boolean) => ({
    needed: () => needed,
    run: async () => {
      await Promise.resolve()
      done.push(name)
    },
  })
  await runSteps([step('a', true), step('b', false), step('c', true)])
  expect(done).toEqual(['a', 'c'])
})

test('a first visit to a game with two languages asks once; the answer is kept', async () => {
  const settings = settingsWith({ languagePicked: false, flashSeen: false })
  const shown: string[] = []
  const step = askLanguage({
    languages: ['en', 'es'],
    settings,
    show: (screen) => shown.push(screen.id),
    picked: () => Promise.resolve(),
  })
  expect(step.needed()).toBe(true)
  await step.run()
  expect(shown).toEqual(['pick-language'])
  expect(settings.all.languagePicked).toBe(true)
  expect(step.needed()).toBe(false)
})

test('a game with one language never asks', () => {
  const settings = settingsWith({ languagePicked: false, flashSeen: false })
  const step = askLanguage({ languages: ['en'], settings, show: () => {}, picked: () => Promise.resolve() })
  expect(step.needed()).toBe(false)
})

test('the flashing-lights warning shows once per device, and never when the game turns it off', async () => {
  const settings = settingsWith({ languagePicked: true, flashSeen: false })
  const asked: unknown[] = []
  const ask = (dialog: { title: unknown }) => {
    asked.push(dialog.title)
    return Promise.resolve('ok')
  }
  const off = askFlashing({ on: false, settings, ask })
  expect(off.needed()).toBe(false)
  const on = askFlashing({ on: true, settings, ask })
  expect(on.needed()).toBe(true)
  await on.run()
  expect(asked).toEqual(['flashingTitle'])
  expect(on.needed()).toBe(false)
})

test('the flashing-lights warning is a full-screen page, its words and button unchanged', async () => {
  const asked: unknown[] = []
  const settings = settingsWith({ languagePicked: true, flashSeen: false })
  await askFlashing({ on: true, settings, ask: (dialog) => (asked.push(dialog), Promise.resolve('ok')) }).run()
  expect(asked).toEqual([
    {
      title: 'flashingTitle',
      body: 'flashingBody',
      buttons: [{ id: 'ok', label: 'flashingOk', main: true }],
      safe: 'ok',
      full: true,
    },
  ])
})

const slowNeeded = (on: boolean, gpuNoted: boolean, slow: boolean): boolean =>
  tellSlowDevice({
    on,
    settings: settingsWith({ languagePicked: true, flashSeen: true, gpuNoted }),
    slow: () => slow,
    ask: () => Promise.resolve('ok'),
  }).needed()

// Rows 6-p and 6-n: the "may run slowly" notice is a full-screen page at the start, once, never a pop-up in play.
test('the slow-device notice is needed only drawing without a graphics card, with the warning on and no mark', () => {
  expect(slowNeeded(true, false, true)).toBe(true)
  expect(slowNeeded(false, false, true)).toBe(false)
  expect(slowNeeded(true, true, true)).toBe(false)
  expect(slowNeeded(true, false, false)).toBe(false)
})

test('the slow-device notice asks at level notice, full screen, and is remembered only once answered', async () => {
  const settings = settingsWith({ languagePicked: true, flashSeen: true, gpuNoted: false })
  const asked: { dialog: unknown; level: unknown }[] = []
  let answer: (id: string) => void = String
  const step = tellSlowDevice({
    on: true,
    settings,
    slow: () => true,
    ask: (dialog, level) => {
      asked.push({ dialog, level })
      return new Promise((done) => (answer = done))
    },
  })
  const running = step.run()
  expect(asked).toEqual([
    {
      dialog: { title: 'mayRunSlowly', buttons: [{ id: 'ok', label: 'ok', main: true }], safe: 'ok', full: true },
      level: 'notice',
    },
  ])
  await Promise.resolve()
  expect(settings.all.gpuNoted).toBe(false)
  expect(step.needed()).toBe(true)
  answer('ok')
  await running
  expect(settings.all.gpuNoted).toBe(true)
  expect(step.needed()).toBe(false)
})

// Review finding 5 (#68): the sideways prompt, the language and the flashing warning all showed at once.
test('the sideways prompt goes first: the next question waits until the phone is turned or Play upright is pressed', async () => {
  const asking = atom(true)
  const seen: string[] = []
  const chain = runSteps([waitSideways(asking), { needed: () => true, run: async () => void seen.push('language') }])
  await Promise.resolve()
  await Promise.resolve()
  expect(seen).toEqual([])
  asking.set(false)
  await chain
  expect(seen).toEqual(['language'])
  expect(waitSideways(atom(false)).needed()).toBe(false)
})
