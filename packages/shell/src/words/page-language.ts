import type { Manifest } from '@automataframework/core'

/** Says on the root of the page which language it is in, and `dir` only for one written from right to left. */
export function markLanguage(
  root: Pick<HTMLElement, 'lang' | 'dir' | 'removeAttribute'>,
  language: string,
  direction: Manifest['direction'] = {},
): void {
  root.lang = language
  if (direction[language] === 'rtl') root.dir = 'rtl'
  else root.removeAttribute('dir')
}
