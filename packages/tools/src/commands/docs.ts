import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import type { Io } from '../lib/command-types.ts'
import { fail, ok } from '../lib/result.ts'

const folder = join(import.meta.dirname, '../../docs')
const input = z.object({
  action: z.enum(['search', 'read']).describe('Search installed documentation or read one page.'),
  query: z.string().trim().min(1).optional().describe('Words to find, for search.'),
  path: z.string().optional().describe('Exact page path returned by search, for read.'),
})

export const docs = {
  summary: 'Search or read the guides, cheatsheet and API reference installed with these tools.',
  input,
  async run({ action, query, path }: z.infer<typeof input>, io: Io) {
    const pages = readdirSync(folder, { recursive: true, encoding: 'utf8' })
      .filter((file) => file.endsWith('.md'))
      .map((file) => file.replaceAll('\\', '/'))
      .toSorted()
    const read = (page: string) => readFileSync(join(folder, page), 'utf8')
    if (action === 'read') {
      if (!path || !pages.includes(path))
        return fail([{ file: '', line: 0, message: 'Unknown page.', fix: 'Use a path returned by search.' }])
      io.say(read(path))
    } else {
      if (!query) return fail([{ file: '', line: 0, message: 'Missing query.', fix: 'Supply words to find.' }])
      const words = query.toLowerCase().split(/\s+/)
      const containsAll = (text: string) => {
        const lower = text.toLowerCase()
        return words.every((word) => lower.includes(word))
      }
      const matches = pages.flatMap((page) => {
        const content = read(page)
        if (!containsAll(page + '\n' + content)) return []
        const lines = content.split('\n')
        const line =
          lines.find(containsAll) ?? lines.find((text) => words.some((word) => text.toLowerCase().includes(word)))
        return [page + ' — ' + (line ?? page).trim().slice(0, 180)]
      })
      io.say(matches.join('\n') || 'No matching pages.')
    }
    return ok(null)
  },
}
