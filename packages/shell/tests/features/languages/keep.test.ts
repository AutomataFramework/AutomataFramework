import { expect, test } from 'bun:test'
import { keepLanguage, keepSeconds, spokenQuestion } from '../../../src/features/languages/keep.ts'

const clock = () => {
  let at = 1000
  return { now: () => at, pass: (ms: number) => void (at += ms) }
}

test('the count starts at 10 and goes down by 1 each second', () => {
  const time = clock()
  const keeper = keepLanguage(time.now)
  keeper.start('en')
  expect(keepSeconds).toBe(10)
  expect(keeper.secondsLeft()).toBe(10)
  time.pass(999)
  expect(keeper.secondsLeft()).toBe(10)
  time.pass(1)
  expect(keeper.secondsLeft()).toBe(9)
  time.pass(8000)
  expect(keeper.secondsLeft()).toBe(1)
})

test('kept at 3 s: the language stays, and nothing is left to go back to', () => {
  const time = clock()
  const keeper = keepLanguage(time.now)
  keeper.start('en')
  time.pass(3000)
  expect(keeper.due()).toBe(false)
  expect(keeper.end('keep')).toBeNull()
  expect(keeper.asking()).toBe(false)
})

test('back at the button gives the language from before', () => {
  const keeper = keepLanguage(clock().now)
  keeper.start('en')
  expect(keeper.end('back')).toBe('en')
  expect(keeper.asking()).toBe(false)
})

test('back at exactly 10 s, and not at 9.999 s', () => {
  const time = clock()
  const keeper = keepLanguage(time.now)
  keeper.start('es')
  time.pass(9999)
  expect(keeper.due()).toBe(false)
  time.pass(1)
  expect(keeper.due()).toBe(true)
  expect(keeper.secondsLeft()).toBe(0)
})

test('a second change cannot start while one is asked', () => {
  const keeper = keepLanguage(clock().now)
  expect(keeper.start('en')).toBe(true)
  expect(keeper.start('es')).toBe(false)
  expect(keeper.end('back')).toBe('en')
  expect(keeper.start('es')).toBe(true)
})

test('nothing asked: nothing is due and an answer changes nothing', () => {
  const keeper = keepLanguage(clock().now)
  expect(keeper.due()).toBe(false)
  expect(keeper.end('back')).toBeNull()
})

test('what is read aloud: the title, the 10 seconds, the line, once, with no count after it', () => {
  expect(
    spokenQuestion({
      title: '¿Seguir en Español?',
      seconds: '10 segundos',
      body: 'Si no eliges, el juego vuelve a English.',
    }),
  ).toBe('¿Seguir en Español? 10 segundos. Si no eliges, el juego vuelve a English.')
})
