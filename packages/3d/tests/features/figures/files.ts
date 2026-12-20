import { bendy, bendySplats } from '../../lib/figure-fixture.ts'
import { glb } from '../../lib/glb.ts'
export function files(surface?: string, textured = true) {
  const input = bendy()
  if (!textured) Reflect.deleteProperty(input.source.meshes[0]!.primitives[0]!, 'material')
  return new Map([
    ['hero.json', Buffer.from(JSON.stringify({ format: 1, id: 'hero', kind: 'figure3D', model: 'body', surface }))],
    ['bendy.glb', glb(input)],
    ['bendy.splat.glb', bendySplats()],
    ['crate.glb', glb()],
  ])
}
export function reader(surface: string) {
  const data = files(surface, false)
  return async (path: string) => new Blob([new Uint8Array(data.get(path)!)])
}
