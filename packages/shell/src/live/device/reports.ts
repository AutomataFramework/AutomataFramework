import type { IncomingMessage } from 'node:http'
import { stripVTControlCharacters } from 'node:util'

export type Preview = {
  guard(request: IncomingMessage, action: 'read' | 'write'): boolean
  authorized(socket: object): boolean
  say(line: string): void
}

function clean(text: string) {
  return Array.from(stripVTControlCharacters(text))
    .filter((character) => {
      const code = character.charCodeAt(0)
      return code >= 32 && (code < 127 || code > 159) && code !== 8232 && code !== 8233
    })
    .join('')
}

function limit(line: string) {
  const bytes = Buffer.from(line)
  if (bytes.length <= 4096) return line
  let end = 4093
  while ((bytes[end]! & 192) === 128) end--
  return bytes.toString('utf8', 0, end) + '…'
}

export function deviceReports(preview: Preview, after: (callback: () => void, delay: number) => void) {
  const clients = new WeakMap<object, { count: number }>()
  return (data: unknown, client: { socket: object }) => {
    if (!preview.authorized(client.socket) || !data || typeof data !== 'object') return
    if (
      !('label' in data) ||
      typeof data.label !== 'string' ||
      !('message' in data) ||
      typeof data.message !== 'string'
    )
      return
    let window = clients.get(client.socket)
    if (!window) {
      const first = { count: 0 }
      clients.set(client.socket, first)
      window = first
      const label = clean(data.label.slice(0, 128))
      after(() => {
        clients.delete(client.socket)
        if (first.count > 10) preview.say(`[${label}] Dropped ${first.count - 10} reports.`)
      }, 1000)
    }
    if (++window.count <= 10)
      preview.say(limit(`[${clean(data.label.slice(0, 128))}] ${clean(data.message.slice(0, 8192))}`))
  }
}
