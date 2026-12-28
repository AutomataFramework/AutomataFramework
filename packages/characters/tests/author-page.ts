import { authorPair } from './author-pair.ts'

function decode(entries: Record<string, string>) {
  return Object.fromEntries(
    Object.entries(entries).map(([path, data]) => [path, Uint8Array.from(atob(data), (char) => char.charCodeAt(0))]),
  )
}
export function run({ project, supplied }: { project: Record<string, string>; supplied: Record<string, string> }) {
  return authorPair(decode(project), decode(supplied))
}
Object.assign(globalThis, { run })
