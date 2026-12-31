import { expect, test } from 'bun:test'
import { clearPlace, interaction, role } from '../../../src/touch-arc/roles.ts'
import { gapBetween } from '../../../src/touch-layout/places.ts'

test('only declared Jump, available items and the contextual Use action occupy arc slots', () => {
  const offer = { verb: 'read', target: 'sign' }
  expect(['jump', 'use', 'wheel', 'dash'].map((action) => role(action, true, offer))).toEqual([
    'jump',
    'interact',
    'quick',
    'extra',
  ])
  expect(role('use', false, undefined)).toBe('extra')
  expect(role('wheel', false, undefined)).toBe('extra')
})

test('the lit hint supplies the verb and target and leaving reach removes the offer', () => {
  const talk = { at: { x: 10, y: 20 }, label: 'talk', thing: 'smith', lit: false }
  const open = { ...talk, label: 'open', thing: 'forge', lit: true }
  expect(interaction([talk])).toEqual({ verb: 'talk', target: 'smith' })
  expect(interaction([talk, open])).toEqual({ verb: 'open', target: 'forge' })
  expect(interaction([])).toBeUndefined()
})

test('extra buttons keep free homes and clear the cluster and one another by twelve pixels', () => {
  const bounds = { left: 0, top: 0, right: 375, bottom: 534 }
  const cluster = { left: 186, top: 412, right: 367, bottom: 526 }
  const home = { left: 220, top: 422, right: 280, bottom: 482 }
  const obstacles = [cluster]
  for (let index = 0; index < 5; index++) {
    const next = clearPlace(home, bounds, obstacles)
    expect(next.right - next.left).toBe(60)
    expect(next.bottom - next.top).toBe(60)
    expect(next.left).toBeGreaterThanOrEqual(0)
    expect(next.top).toBeGreaterThanOrEqual(0)
    expect(next.right).toBeLessThanOrEqual(bounds.right)
    expect(next.bottom).toBeLessThanOrEqual(bounds.bottom)
    for (const other of obstacles) expect(gapBetween(next, other)).toBeGreaterThanOrEqual(12)
    expect(clearPlace(next, bounds, obstacles)).toEqual(next)
    obstacles.push(next)
  }
})
