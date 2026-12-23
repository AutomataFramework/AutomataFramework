import type { LoadedManifest } from '@automataframework/core'
import type { PageFile } from '../../formats/screen-schemas.ts'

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

export function loadingPictures(page: Partial<PageFile>, manifest: LoadedManifest) {
  const ids = new Set([page.loadingArt?.picture, ...Object.values(page.loadingArt?.levels ?? {})])
  function path(episode?: string, save?: () => string) {
    let level: unknown
    if (save && page.loadingArt?.levels) {
      try {
        level = JSON.parse(save()).state
        for (const key of (page.loadingArt.level ?? 'game.levels.now').split('.')) {
          level = level && typeof level === 'object' && Object.hasOwn(level, key) ? Reflect.get(level, key) : undefined
        }
      } catch {
        /* A damaged save is reported by the save reader. */
      }
    }
    const id = loadingArtFor(page, { episode, level: typeof level === 'string' ? level : undefined })
    return manifest.assets.find((asset) => asset.id === id && asset.kind === 'image')?.path
  }
  return {
    path,
    stage: { ...manifest, assets: manifest.assets.filter((asset) => asset.kind !== 'image' || !ids.has(asset.id)) },
  }
}

export const band = (art: string | undefined) =>
  art
    ? 'position:absolute;bottom:0;width:100%;box-sizing:border-box;background:black;padding:12px 16px;text-align:center'
    : 'position:relative;background:black;padding-block:8px'
