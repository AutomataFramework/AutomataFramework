import { afterEach, expect, test } from 'bun:test'
import { pageTags } from '../../../src/startup/tags.ts'

const { document: page, matchMedia: media } = globalThis
afterEach(() => void Object.assign(globalThis, { document: page, matchMedia: media }))

function open({ touch, development }: { touch: boolean; development: boolean }) {
  const mark = development ? 'meta[name="automata-dev"]' : ''
  Object.assign(globalThis, {
    document: { querySelector: (selector: string) => (selector === mark ? {} : null) },
    matchMedia: (query: string) => ({ matches: touch && query === '(pointer: coarse)' }),
  })
  return pageTags()
}

test('the page gives touch before debug, each only while it holds', () => {
  expect(open({ touch: true, development: true })).toEqual(['touch', 'debug'])
  expect(open({ touch: true, development: false })).toEqual(['touch'])
  expect(open({ touch: false, development: true })).toEqual(['debug'])
  expect(open({ touch: false, development: false })).toEqual([])
})
