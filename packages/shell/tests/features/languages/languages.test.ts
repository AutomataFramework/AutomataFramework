import { expect, test } from 'bun:test'
import { openLanguages, shellLanguages } from '../../../src/features/languages/languages.ts'

test('the shell speaks six languages, English first: English, Spanish, Portuguese, Japanese, Chinese, Korean', () => {
  expect([...shellLanguages]).toEqual(['en', 'es', 'pt', 'ja', 'zh', 'ko'])
})

/** The few page parts the languages part touches, standing in for a browser's. */
function pageStandIn(): void {
  const listeners = { addEventListener: () => undefined, removeEventListener: () => undefined }
  Object.assign(globalThis, {
    document: { ...listeners, head: { appendChild: (node: unknown) => node }, createElement: () => ({}) },
  })
}
const noOne = (): void => undefined
const word = (name: string): string => name

/** Settings kept in a plain object, told to one listener as they change. */
function settingsStandIn(language: string) {
  const kept: Record<string, unknown> = { language, languageBefore: '' }
  let told: (all: never) => void = noOne
  return {
    kept,
    get: (name: string) => kept[name] as never,
    set: (name: string, value: unknown) => ((kept[name] = value), told(kept as never)),
    subscribe: (listener: (all: never) => void) => ((told = listener), listener(kept as never)),
  }
}

test('changeLanguage before start-up sets the language and asks nothing; after, it asks to keep it', async () => {
  pageStandIn()
  const settings = settingsStandIn('en')
  const api = { started: false }
  const languages = openLanguages(settings, api)
  const asked: unknown[] = []
  // The question is answered as the shell's dialog answers it, so its count stops and never runs on into a later test.
  let settle: ((answer: string) => void) | undefined
  const parts = {
    ask: (question: unknown) => (asked.push(question), new Promise<string>((done) => (settle = done))),
    answer: (answer: string) => settle?.(answer),
  }
  languages.change('es', parts as never, word)
  expect(settings.kept['language']).toBe('es')
  expect(settings.kept['languageBefore']).toBe('')
  await new Promise((done) => setTimeout(done, 400))
  expect(asked).toEqual([])

  api.started = true
  languages.change('en', parts as never, word)
  expect(settings.kept['language']).toBe('en')
  expect(settings.kept['languageBefore']).toBe('es')
  await new Promise((done) => setTimeout(done, 400))
  expect(asked).toHaveLength(1)
  parts.answer('keep')
  await new Promise((done) => setTimeout(done, 0))
  Reflect.deleteProperty(globalThis, 'document')
})
