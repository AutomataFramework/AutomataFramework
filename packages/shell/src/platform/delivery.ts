import type { HostPort } from '@automataframework/core'

type Page = { createElement(tag: 'a'): { href: string; download: string; click(): void } }
type Links = { createObjectURL(file: Blob): string; revokeObjectURL(url: string): void }

export function deliverFile(page: () => Page = () => document, links: Links = URL): HostPort['deliver'] {
  return async (file, name) => {
    try {
      const link = page().createElement('a')
      link.href = links.createObjectURL(file)
      setTimeout(() => links.revokeObjectURL(link.href), 60_000)
      link.download = name
      link.click()
      return { how: 'device' }
    } catch (error) {
      return { how: 'refused', reason: String(error) }
    }
  }
}
