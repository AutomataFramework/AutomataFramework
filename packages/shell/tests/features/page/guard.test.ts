import { expect, test } from 'bun:test'
import { type ErrorLike, guardPage } from '../../../src/features/page/guard.ts'

/** A stand-in window: the test fires its `error` and `unhandledrejection` events by hand. */
const fakeWindow = () => {
  const listeners = new Map<string, ((event: ErrorLike) => void)[]>()
  return {
    addEventListener: (type: string, run: (event: ErrorLike) => void): void =>
      void listeners.set(type, [...(listeners.get(type) ?? []), run]),
    fire: (type: string, event: ErrorLike) => {
      for (const run of listeners.get(type) ?? []) run({ preventDefault: () => {}, ...event })
    },
  }
}

test('an error anywhere on the page, or a promise nobody caught, shows the error screen once until it is cleared', () => {
  const page = fakeWindow()
  const shown: unknown[] = []
  const logged: unknown[] = []
  const guard = guardPage(
    page,
    (error) => shown.push(error),
    (error) => logged.push(error),
  )
  const broke = new Error('broke')
  page.fire('error', { message: 'broke', error: broke })
  page.fire('unhandledrejection', { reason: new Error('again') })
  expect(shown).toEqual([broke])
  expect(logged).toHaveLength(2)
  guard.clear()
  page.fire('unhandledrejection', { reason: 'no' })
  expect(shown).toEqual([broke, 'no'])
})

test('the ResizeObserver message and a script error from another site (an extension) are logged, never shown', () => {
  const page = fakeWindow()
  const shown: unknown[] = []
  const logged: unknown[] = []
  guardPage(
    page,
    (error) => shown.push(error),
    (error) => logged.push(error),
  )
  page.fire('error', { message: 'ResizeObserver loop completed with undelivered notifications.' })
  page.fire('error', { message: 'ResizeObserver loop limit exceeded' })
  page.fire('error', { message: 'Script error.', error: null })
  expect(shown).toEqual([])
  expect(logged).toHaveLength(3)
})
