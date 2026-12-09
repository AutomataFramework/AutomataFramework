import { expect, test } from 'bun:test'
import { atom } from 'nanostores'
import { askFlashing, askLanguage, runSteps, waitSideways } from '../../../src/features/startup/startup.ts'

const settingsWith = (start: { languagePicked: boolean; flashSeen: boolean }) => {
  const all = { ...start }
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
