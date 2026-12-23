import { readModel3D } from '@automataframework/3d/scene'
import type { LinkCheck, Problem, Path } from '@automataframework/core'
import type { Environment3D } from './schema.ts'

const locations = Symbol('locations')
export const environmentCheck3D: LinkCheck = {
  kind: 'environment3D',
  locate(file, lineOf) {
    Object.defineProperty(file, locations, { value: lineOf, configurable: true })
  },
  problems({
    manifest,
    files,
    readModelBytes,
  }: Parameters<LinkCheck['problems']>[0] & { readModelBytes?: (path: string) => Uint8Array }) {
    const problems: Problem[] = []
    const models = new Map(
      manifest.assets.filter((asset) => asset.kind === 'model3D').map((asset) => [asset.id, asset]),
    )
    const supported = new Map<string, boolean>()
    for (const entry of manifest.content) {
      if (entry.kind !== 'environment3D') continue
      const file = files[entry.id] as Environment3D | undefined
      if (!file) continue
      function check(model: string, path: Path, surface?: 'mesh' | 'splat') {
        const asset = models.get(model)
        const location = {
          file: entry.path,
          line: (file! as { [locations]?: (path: Path) => number })[locations]?.(path) ?? 1,
        }
        if (!asset) {
          problems.push({
            ...location,
            message: `"${model}" is not a model3D asset.`,
            fix: 'List a model3D asset in automata.json.',
          })
          return
        }
        if (!surface || !readModelBytes) return
        const key = model + '/' + surface
        if (!supported.has(key)) {
          try {
            supported.set(key, readModel3D({ ...asset, surface }, readModelBytes(asset.path)).ok)
          } catch {
            supported.set(key, false)
          }
        }
        if (!supported.get(key))
          problems.push({
            ...location,
            message: `"${model}" cannot draw ${surface}.`,
            fix: `Supply a .glb with ${surface === 'mesh' ? 'triangles' : 'splats'}.`,
          })
      }
      for (const [name, piece] of Object.entries(file.pieces)) {
        if ('parts' in piece) continue
        check(
          piece.model,
          ['pieces', name, models.has(piece.model) && piece.surface ? 'surface' : 'model'],
          piece.surface,
        )
        piece.collider?.forEach((shape, index) => {
          if (shape.shape === 'mesh') check(shape.model, ['pieces', name, 'collider', index, 'model'], 'mesh')
        })
      }
      file.sectors.forEach((sector, index) =>
        sector.pieces?.forEach((item, slot) => {
          const piece = file.pieces[item.piece]
          if (item.surface && piece && 'model' in piece)
            check(piece.model, ['sectors', index, 'pieces', slot, 'surface'], item.surface)
        }),
      )
    }
    return problems
  },
}
