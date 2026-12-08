import { expect, test } from 'bun:test'
import { keptPicture } from '../../../src/features/saves/picture.ts'

const jpeg = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwg=='
const webp = 'data:image/webp;base64,UklGRiQAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAAwA0JaQAA3AA/vuUAAA='

test('a JPEG and a WebP data URL are kept as they are', () => {
  expect(keptPicture(jpeg)).toBe(jpeg)
  expect(keptPicture(webp)).toBe(webp)
})

test('an address is dropped, so nothing is ever asked for over the network', () => {
  expect(keptPicture('https://example.com/picture.jpg')).toBeUndefined()
  expect(keptPicture('//example.com/picture.jpg')).toBeUndefined()
  expect(keptPicture('data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=')).toBeUndefined()
  expect(keptPicture('data:image/png;base64,iVBORw0KGgo=')).toBeUndefined()
})

test('24,000 characters is kept and 24,001 is dropped', () => {
  const prefix = 'data:image/jpeg;base64,'
  const longest = prefix + 'A'.repeat(24_000 - prefix.length)
  expect(longest.length).toBe(24_000)
  expect(keptPicture(longest)).toBe(longest)
  expect(keptPicture(`${longest}A`)).toBeUndefined()
})

test('a stray character after the comma is dropped', () => {
  for (const stray of ['"', ' ', '<', ')', '\n', '%', '#', '?', ';'])
    expect(keptPicture(`${jpeg.slice(0, 40)}${stray}${jpeg.slice(40)}`)).toBeUndefined()
  expect(keptPicture('data:image/jpeg;base64,')).toBeUndefined()
})

test('something that is not a string is dropped', () => {
  for (const value of [undefined, null, 0, 12, true, {}, [], [jpeg], { picture: jpeg }])
    expect(keptPicture(value)).toBeUndefined()
})
