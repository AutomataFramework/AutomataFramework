import type { Page } from '@playwright/test'
import { gapBetween } from '../../src/touch-layout/places.ts'
import { expect, frames, screenIs } from './fixture.ts'
import { send, settled } from './notice-page.ts'
import type { ServerMessage } from '../../src/online/protocol.ts'

type Wire = {
  ['__automataRooms']: { connect: () => Promise<unknown> }
  deliver(message: ServerMessage): void
  disconnect(): void
}

const room = (players = 2, ready = false, connected = true): ServerMessage => ({
  type: 'room',
  code: 'K7QM',
  token: 'held',
  place: 0,
  count: 0,
  places: Array.from({ length: players }, (_, place) => ({ place, ready, connected: place === 0 || connected })),
})

export const disconnect = (page: Page) => page.evaluate(() => (window as unknown as Wire).disconnect())

// Hold each transient state long enough to measure the real screen. Only the transport is scripted.
export async function board(page: Page, word: string) {
  await page.evaluate(() => {
    const wire = window as unknown as Wire
    function signal(callback: () => void) {
      wire.disconnect = callback
    }
    signal.remove = () => {}
    wire['__automataRooms'].connect = async () => ({
      reconnection: {},
      send() {},
      leave: async () => {},
      onLeave: signal,
      onError: signal,
      onMessage(_: string, receive: Wire['deliver']) {
        wire.deliver = receive
        return () => {}
      },
    })
  })
  await send(page, 'leave-room')
  await send(page, 'join-room')
  await page.locator('.entry').waitFor()
  await page.keyboard.type('K7QM')
  await page.locator('.answer').waitFor()
  const deliver = (...messages: ServerMessage[]) =>
    page.evaluate((list) => {
      const wire = window as unknown as Wire
      for (const message of list) wire.deliver(message)
    }, messages)
  if (word === 'onlineWaking') return
  if (word === 'onlineNoServer') return disconnect(page)
  if (
    word === 'onlineWrongVersion' ||
    word === 'onlineNoRoom' ||
    word === 'onlineTooManyTries' ||
    word === 'onlineRoomPlaying' ||
    word === 'onlineRoomFull' ||
    word === 'onlineCouldNotReturn'
  )
    return deliver({ type: 'refused', why: word })
  if (word === 'room') return deliver(room())
  await deliver(room(2, true), { type: 'start', seed: 17, here: [0, 1], most: 4 })
  if (word !== 'onlineWaitingFor') await deliver({ type: 'idle', place: 1, from: 2, to: 600 })
  await screenIs(page, 'play')
  await frames(page, 4)
  await page
    .locator('[data-notice=jump] button')
    .evaluateAll((buttons) => buttons.forEach((button) => (button as HTMLButtonElement).click()))
  if (word === 'game-menu') return send(page, 'pause')
  if (word === 'onlineCannotKeep' || word === 'onlineTooFew')
    return deliver({ type: 'ended', why: word }, room(word === 'onlineTooFew' ? 1 : 2))
  if (word === 'onlineSplit' || word === 'onlineTogether') {
    await deliver({ type: 'split', tick: 30 })
    if (word === 'onlineTogether') await deliver({ type: 'capture' })
  } else if (word === 'onlineYouLostLine') await disconnect(page)
  else if (word === 'onlineLeft') await deliver(room(1))
  else if (word === 'onlineLostLine' || word === 'onlineBack') {
    await deliver(room(2, false, false))
    if (word === 'onlineBack') {
      await page.locator('[data-notice=onlineLostLine] button').click()
      await deliver(room())
    }
  }
}

export async function picture(page: Page, path: string, selector: string) {
  const element = page.locator(selector)
  await expect(element).toBeVisible()
  await page.evaluate(() => document.fonts.ready)
  await settled(page)
  await frames(page, 2)
  await hintsFit(page)
  if (await element.evaluate((el) => el.matches('.answer'))) {
    const size = await element.locator('p').evaluate((body) => parseFloat(getComputedStyle(body).fontSize))
    expect(size, path).toBeGreaterThanOrEqual(20)
  } else if (await element.evaluate((el) => el.matches('.popup'))) {
    await expect(page.locator('.hud [data-action=pause]')).toBeVisible()
    const chips = await page
      .locator('.hud .chip:visible')
      .evaluateAll((items) => items.map((item) => item.getBoundingClientRect().toJSON() as DOMRect))
    expect(chips.length).toBeGreaterThan(1)
    for (const [index, chip] of chips.entries())
      for (const other of chips.slice(index + 1)) expect(gapBetween(chip, other), path).toBeGreaterThanOrEqual(4)
  }
  await page.screenshot({ path, scale: 'css' })
  const broken = await element.evaluate((el) => {
    const bounds = el.closest('.automata-shell')!.getBoundingClientRect()
    return [el, ...el.querySelectorAll('button,p,h1,.lbl,.pill')]
      .filter((one) => {
        const r = one.getBoundingClientRect()
        const clipped = getComputedStyle(one).overflowY !== 'visible'
        return (
          one.clientWidth &&
          ((clipped && one.scrollHeight > one.clientHeight + 1) ||
            one.scrollWidth > one.clientWidth + 1 ||
            r.left < bounds.left - 1 ||
            r.top < bounds.top - 1 ||
            r.right > bounds.right + 1 ||
            r.bottom > bounds.bottom + 1)
        )
      })
      .map((one) => [one.className, one.clientWidth, one.scrollWidth, one.clientHeight, one.scrollHeight])
  })
  expect(broken, path).toEqual([])
}

export async function hintsFit(page: Page) {
  const line = page.locator('.automata-controls-banner .line.paged')
  const clipped = await line.evaluate((row) =>
    [...row.querySelectorAll('.hint, .hint kbd')]
      .filter(
        (hint) =>
          getComputedStyle(hint).visibility === 'visible' &&
          hint.getBoundingClientRect().right > row.getBoundingClientRect().right,
      )
      .map((hint) => hint.textContent),
  )
  expect(clipped).toEqual([])
}
