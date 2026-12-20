import type { Action } from '@automataframework/core'
import { keyName } from './remap.ts'

type Word = (name: string, gaps?: Record<string, unknown>) => string

export function stickLabel({ axis }: Action, keys: string[], word: Word): string {
  if (axis && !keys.length) return '–'
  const [first, second, up, down] = keys.map((key) => (key ? keyName(key) : '–'))
  const codes = keys.join()
  if (axis === 'horizontal')
    return codes === 'ArrowLeft,ArrowRight'
      ? word('arrowsHorizontal')
      : word('stickKeysHorizontal', { left: first, right: second })
  if (axis === 'vertical')
    return codes === 'ArrowUp,ArrowDown'
      ? word('arrowsVertical')
      : word('stickKeysVertical', { up: first, down: second })
  return codes === 'ArrowLeft,ArrowRight,ArrowUp,ArrowDown'
    ? ''
    : word('stickKeys', { left: first, right: second, up, down })
}
