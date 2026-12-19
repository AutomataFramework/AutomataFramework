import type { PageFile } from '../formats/formats.ts'

export function loadingArtFor(
  page: Partial<PageFile>,
  about: { level?: string | undefined; episode?: string | undefined },
): string | undefined {
  const { levels, picture } = page.loadingArt ?? {}
  for (const id of [about.level, about.episode]) {
    if (id && levels && Object.hasOwn(levels, id)) return levels[id]
  }
  return picture
}
