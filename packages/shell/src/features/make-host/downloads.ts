import type { Files } from '../host/host.ts'

type Page = { createElement(tag: 'a'): { href: string; download: string; click(): void } }
type Links = { createObjectURL(file: Blob): string; revokeObjectURL(url: string): void }

/** How long a saved file's link stays alive after its download starts: long enough for a slow browser to take it. */
const keepLink = 60_000

/** Files when the game is not sandboxed: each saved file goes to the browser's downloads under its name. */
export const downloads = (page: () => Page = () => document, links: Links = URL): Files => ({
  sandboxed: false,
  async saveFile(file, name) {
    const url = links.createObjectURL(file)
    const link = page().createElement('a')
    link.href = url
    link.download = name
    link.click()
    setTimeout(() => links.revokeObjectURL(url), keepLink)
  },
})
