import { expect, test } from 'bun:test'
import { stateMachine } from '../../../src/index.ts'

/** What a state did, in order: "enter walking", "update ground", "leave hurt". */
type Log = string[]

/** A state that writes each call it gets in the log, with `extra` for its parent and its own handle. */
function logged(name: string, extra: { parent?: string; handle?: (event: string, log: Log) => boolean } = {}) {
  return {
    ...extra,
    enter: (log: Log) => void log.push(`enter ${name}`),
    update: (log: Log) => void log.push(`update ${name}`),
    leave: (log: Log) => void log.push(`leave ${name}`),
  }
}

// Standing and walking share a parent, `ground`, which takes the `dash` event; `air` sits under `body`, the root.
const moving = stateMachine<Log>({
  body: logged('body', { handle: (event, log) => event === 'poke' && log.push('body took poke') > 0 }),
  ground: logged('ground', {
    parent: 'body',
    handle: (event, log) => event === 'dash' && log.push('ground took dash') > 0,
  }),
  standing: logged('standing', { parent: 'ground' }),
  walking: logged('walking', { parent: 'ground' }),
  air: logged('air', { parent: 'body' }),
  opening: logged('opening'),
  hurt: logged('hurt', { handle: (event, log) => event === 'dash' && log.push('hurt took dash') > 0 }),
})

test('push enters the new top and pauses the one under it; pop leaves the top and the one under carries on', () => {
  const [stack, log]: [string[], Log] = [[], []]
  moving.push(stack, 'standing', log)
  moving.push(stack, 'opening', log)
  expect(stack).toEqual(['standing', 'opening'])
  moving.update(stack, log)
  expect(moving.pop(stack, log)).toBe(true)
  moving.update(stack, log)
  expect(stack).toEqual(['standing'])
  expect(log).toEqual([
    'enter standing',
    'enter opening',
    // A paused state is not updated: only the top and its parents run.
    'update opening',
    'leave opening',
    'update body',
    'update ground',
    'update standing',
  ])
})

test('replace leaves the top and enters the new one; popTo pops down to a named state', () => {
  const [stack, log]: [string[], Log] = [['standing'], []]
  moving.replace(stack, 'walking', log)
  moving.push(stack, 'opening', log)
  moving.push(stack, 'hurt', log)
  expect(moving.popTo(stack, 'walking', log)).toBe(true)
  expect(stack).toEqual(['walking'])
  expect(log).toEqual(['leave standing', 'enter walking', 'enter opening', 'enter hurt', 'leave hurt', 'leave opening'])
  expect(moving.popTo(stack, 'walking', log)).toBe(true)
  expect(log.length).toBe(6)
})

test('popTo a state not in the stack is refused and changes nothing', () => {
  const [stack, log]: [string[], Log] = [['standing', 'opening'], []]
  expect(moving.popTo(stack, 'air', log)).toBe(false)
  expect(stack).toEqual(['standing', 'opening'])
  expect(log).toEqual([])
})

test('popping the last state is refused and changes nothing: a thing is always in some state', () => {
  const [stack, log]: [string[], Log] = [['standing'], []]
  expect(moving.pop(stack, log)).toBe(false)
  expect(stack).toEqual(['standing'])
  expect(log).toEqual([])
})

test('update runs the parents first, outermost first', () => {
  const log: Log = []
  moving.update(['walking'], log)
  expect(log).toEqual(['update body', 'update ground', 'update walking'])
})

test('handle offers the event to the top, then up its parents, and stops at the first that takes it', () => {
  const log: Log = []
  // Walking has no handle: its parent takes the dash.
  expect(moving.handle(['walking'], 'dash', log)).toBe(true)
  // Up to the grandparent.
  expect(moving.handle(['walking'], 'poke', log)).toBe(true)
  // Hurt takes the dash itself, so the ground under it never hears it.
  expect(moving.handle(['walking', 'hurt'], 'dash', log)).toBe(true)
  expect(moving.handle(['walking'], 'sing', log)).toBe(false)
  expect(log).toEqual(['ground took dash', 'body took poke', 'hurt took dash'])
})

test('isIn is true for the top and for its parents at any depth; top names the top', () => {
  expect(moving.isIn(['air', 'walking'], 'walking')).toBe(true)
  expect(moving.isIn(['walking'], 'ground')).toBe(true)
  expect(moving.isIn(['walking'], 'body')).toBe(true)
  expect(moving.isIn(['walking'], 'air')).toBe(false)
  // A paused state under the top is not where the thing is now.
  expect(moving.isIn(['walking', 'opening'], 'walking')).toBe(false)
  expect(moving.top(['walking', 'opening'])).toBe('opening')
  expect(moving.top([])).toBeUndefined()
})

test('enter and leave run for the named state only, never its parents', () => {
  const log: Log = []
  moving.replace(['standing'], 'air', log)
  expect(log).toEqual(['leave standing', 'enter air'])
})

test('an unknown state throws a sentence that names it and lists the ones there are', () => {
  expect(() => moving.push([], 'flying', [])).toThrow(
    'There is no state "flying". The states are: body, ground, standing, walking, air, opening, hurt.',
  )
  expect(() => moving.replace(['standing'], 'swimming', [])).toThrow('There is no state "swimming".')
  expect(() => moving.update(['ghost'], [])).toThrow('There is no state "ghost".')
  expect(() => stateMachine({ a: { parent: 'nowhere' } })).toThrow('There is no state "nowhere".')
})

test('a parent chain that loops throws a sentence that names the state where it loops', () => {
  expect(() => stateMachine({ a: { parent: 'b' }, b: { parent: 'c' }, c: { parent: 'a' } })).toThrow(
    'The parents of "a" loop at "a" (a, b, c, a): a parent chain must end.',
  )
  // A loop the first state only leads into is named where it loops, not at the first state.
  expect(() => stateMachine({ a: { parent: 'b' }, b: { parent: 'c' }, c: { parent: 'b' } })).toThrow(
    'The parents of "a" loop at "b" (a, b, c, b): a parent chain must end.',
  )
  expect(() => stateMachine({ alone: { parent: 'alone' } })).toThrow('The parents of "alone" loop at "alone"')
})

test('two machines on one thing keep two stacks: how it moves and what it holds', () => {
  type Hero = { log: Log; moves: string[]; holds: string[] }
  const holding = stateMachine<Hero>({
    empty: {},
    star: { enter: (hero) => void hero.log.push('picked up star'), update: (hero) => void hero.log.push('shine') },
  })
  const walker = stateMachine<Hero>({
    standing: {},
    walking: { update: (hero) => void hero.log.push('step') },
  })
  const hero: Hero = { log: [], moves: ['standing'], holds: ['empty'] }
  walker.replace(hero.moves, 'walking', hero)
  holding.replace(hero.holds, 'star', hero)
  walker.update(hero.moves, hero)
  holding.update(hero.holds, hero)
  expect(hero).toEqual({ log: ['picked up star', 'step', 'shine'], moves: ['walking'], holds: ['star'] })
})
