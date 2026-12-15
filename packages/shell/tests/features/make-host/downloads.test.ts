import { expect, test } from 'bun:test'
import { downloads } from '../../../src/features/make-host/downloads.ts'

function fakePage() {
  const clicked: { href: string; download: string }[] = []
  const made: Blob[] = []
  const page = {
    createElement: () => {
      const link = { href: '', download: '', click: () => clicked.push({ href: link.href, download: link.download }) }
      return link
    },
  }
  const links = {
    createObjectURL: (file: Blob) => {
      made.push(file)
      return `blob:file-${made.length}`
    },
    revokeObjectURL: () => {},
  }
  return { page, links, clicked, made }
}

test('not sandboxed: a saved file goes to the downloads under its name', async () => {
  const fake = fakePage()
  const files = downloads(() => fake.page, fake.links)
  const file = new Blob(['picture'], { type: 'image/png' })
  await files.saveFile(file, 'round.png')
  expect(files.sandboxed).toBe(false)
  expect(files.hostName).toBeUndefined()
  expect(fake.made).toEqual([file])
  expect(fake.clicked).toEqual([{ href: 'blob:file-1', download: 'round.png' }])
})
