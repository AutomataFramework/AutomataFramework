import { expect, test } from 'bun:test'
import { plusOfferScreen } from '../../../src/features/plus-offer/offer.ts'

test('without an eligible save the only offer is the main menu', () => {
  const buttons = plusOfferScreen(false).items.filter((item) => item.type === 'button')
  expect(buttons).toEqual([expect.objectContaining({ does: 'main-menu', main: true })])
})
