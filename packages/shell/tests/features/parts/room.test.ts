import { expect, test } from 'bun:test'
import { noticeRoom, priority, placeNotice } from '../../../src/features/notice-room/room.ts'
test('B76 · the top lane gives way to a side, never below the player', () => {
  const stage = { left: 0, top: 0, right: 640, bottom: 183 }
  const player = { left: 298, top: 70, right: 342, bottom: 114 }
  const full = { width: 300, height: 40 }
  expect(noticeRoom(stage, [], player, full)).toEqual({ x: 170, y: 22 })
  const top = { ...stage, bottom: 65 }
  expect(noticeRoom(stage, [top], player, full)).toBeUndefined()
  expect(noticeRoom(stage, [top], player, { width: 70, height: 40 }, true)).toEqual({ x: 8, y: 73 })
  expect(noticeRoom(stage, [stage], player, { width: 70, height: 40 }, true)).toBeUndefined()
  expect(['coin', 'achievementEarned', 'goalNew'].toSorted((a, b) => priority(a) - priority(b))).toEqual([
    'goalNew',
    'achievementEarned',
    'coin',
  ])
})

const measure = () => ({ width: 100, height: 36 })

test('B76 · wrap, remove the guide, then use a safe smaller ring before moving to the top', () => {
  const stage = { left: 0, top: 0, right: 640, bottom: 212 }
  const player = { left: 298, top: 120, right: 342, bottom: 164 }
  const guide = { left: 300, right: 340, top: 60, bottom: 110 }
  const ring = { full: [guide], unguided: [guide], small: [], draw() {} }
  expect(placeNotice(stage, [], player, ring, false, measure)).toEqual({ x: 270, y: 76, layout: 'small' })
  expect(placeNotice(stage, [], player, { ...ring, unguided: [] }, false, measure)?.layout).toBe('unguided')
  expect(placeNotice(stage, [], player, { ...ring, small: [guide] }, false, measure)?.y).toBe(8)
})

test('B76 · a full notice waits when only the corners below the player are free', () => {
  const stage = { left: 0, top: 0, right: 640, bottom: 212 }
  const player = { left: 298, top: 70, right: 342, bottom: 114 }
  const blocked = { ...stage, bottom: player.bottom - 8 }
  expect(noticeRoom(stage, [blocked], player, { width: 80, height: 36 })).toBeUndefined()
})
