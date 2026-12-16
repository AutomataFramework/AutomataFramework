import { expect, test } from 'bun:test'
import { type Dialog, createModals } from '../../../src/features/modals/modals.ts'

const card = (title: string, ids: string[] = ['ok']): Dialog => ({
  title,
  buttons: ids.map((id) => ({ id, label: id })),
  safe: ids[0] ?? 'ok',
})

test('a notice alone shows, and closes on its answer', async () => {
  const modals = createModals()
  expect(modals.levels()).toEqual(['none'])
  const answered = modals.ask(card('mayRunSlowly'), 'notice')
  expect(modals.dialog.get()?.title).toBe('mayRunSlowly')
  expect(modals.levels()).toEqual(['none', 'notice'])
  modals.answer('ok')
  expect(await answered).toBe('ok')
  expect(modals.dialog.get()).toBeNull()
  expect(modals.levels()).toEqual(['none'])
})

test('a question asked while a notice shows goes on top; closing it shows the same notice again, then none', async () => {
  const modals = createModals()
  const notice = modals.ask(card('mayRunSlowly'), 'notice')
  const shownNotice = modals.dialog.get()
  const question = modals.ask(card('pickOne', ['yes', 'no']))
  expect(modals.levels()).toEqual(['none', 'notice', 'question'])
  expect(modals.dialog.get()?.title).toBe('pickOne')
  modals.answer('no')
  expect(await question).toBe('no')
  expect(modals.levels()).toEqual(['none', 'notice'])
  expect(modals.dialog.get()).toBe(shownNotice)
  modals.answer('ok')
  expect(await notice).toBe('ok')
  expect(modals.levels()).toEqual(['none'])
  expect(modals.dialog.get()).toBeNull()
})

test('a notice asked while a question shows waits, and shows after it', async () => {
  const modals = createModals()
  const question = modals.ask(card('pickOne'))
  const notice = modals.ask(card('mayRunSlowly'), 'notice')
  expect(modals.levels()).toEqual(['none', 'question'])
  expect(modals.dialog.get()?.title).toBe('pickOne')
  modals.answer('ok')
  expect(await question).toBe('ok')
  expect(modals.levels()).toEqual(['none', 'notice'])
  expect(modals.dialog.get()?.title).toBe('mayRunSlowly')
  modals.answer('ok')
  expect(await notice).toBe('ok')
  expect(modals.levels()).toEqual(['none'])
})

test('two of one level show in the order asked', async () => {
  const modals = createModals()
  const first = modals.ask(card('one', ['x']), 'notice')
  const second = modals.ask(card('two', ['y']), 'notice')
  expect(modals.dialog.get()?.title).toBe('one')
  modals.answer('x')
  expect(await first).toBe('x')
  expect(modals.dialog.get()?.title).toBe('two')
  expect(modals.levels()).toEqual(['none', 'notice'])
  modals.answer('y')
  expect(await second).toBe('y')
  expect(modals.levels()).toEqual(['none'])
})

test('an answer the shown modal does not have changes nothing, and with none shown nothing happens', () => {
  const modals = createModals()
  modals.answer('ok')
  modals.escape()
  expect(modals.levels()).toEqual(['none'])
  void modals.ask(card('one', ['x']), 'notice')
  modals.answer('nope')
  expect(modals.dialog.get()?.title).toBe('one')
  expect(modals.levels()).toEqual(['none', 'notice'])
})

test("escape gives the shown modal's safe answer", async () => {
  const modals = createModals()
  const notice = modals.ask(card('mayRunSlowly'), 'notice')
  const question = modals.ask({ ...card('leave', ['stay', 'go']), safe: 'stay' })
  modals.escape()
  expect(await question).toBe('stay')
  expect(modals.dialog.get()?.title).toBe('mayRunSlowly')
  modals.escape()
  expect(await notice).toBe('ok')
})
