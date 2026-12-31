import { z } from 'zod'
import { besideOrNext } from '../lib/beside.ts'
import type { Io } from '../lib/command-types.ts'
import { nodeFolder } from '../lib/node-folder.ts'
import { fail, ok } from '../lib/result.ts'
import type { Maps, MapGeometry } from './types.ts'
import { bakeProject } from './project.ts'

const input = z.object({
  id: z.string().trim().min(1).optional().describe('Bake only this map or level.'),
  navigation: z.string().trim().min(1).optional().describe('Read a baked navigation mesh from this project file.'),
})

const problem = (file: string, message: string, fix: string) => fail([{ file, line: 1, message, fix }])

async function navigationGeometry(cwd: string, file: string, maps: Maps) {
  const bytes = await nodeFolder(cwd).read(file.replaceAll('\\', '/'))
  const mesh = JSON.parse(new TextDecoder().decode(bytes))
  if (mesh?.format !== 1 || !mesh.mesh?.tiles) throw Error('Expected a format 1 navigation mesh.')
  return maps.geometryOfNavigation(mesh)
}

export const mapBake = {
  summary: 'Bake level geometry or a navigation mesh into static map files.',
  input,
  async run({ id, navigation }: z.infer<typeof input>, io: Io) {
    const maps = await besideOrNext<Maps>(io.cwd, '@automataframework/extensions', 'entries/maps').catch(
      () => undefined,
    )
    if (
      !maps?.mapGeometrySchema ||
      !maps.resolveMap ||
      !maps.geometryOfNavigation ||
      !maps.mapKind ||
      !maps.mapGeometryKind ||
      !maps.mapSchema
    )
      return problem(
        '',
        'The maps extension is unavailable.',
        'Install or update @automataframework/extensions in this game.',
      )
    let geometry: MapGeometry | undefined
    if (navigation) {
      try {
        geometry = await navigationGeometry(io.cwd, navigation, maps)
      } catch {
        return problem(navigation, 'Cannot read the navigation mesh.', 'Use a format 1 mesh file inside the project.')
      }
    }
    try {
      const changed = bakeProject(io.cwd, maps, id, geometry)
      for (const path of changed) io.say(`Changed public/${path}.`)
      if (!changed.length) io.say('Nothing had to change.')
      return ok({ changed })
    } catch (error) {
      const message = error instanceof z.ZodError ? error.issues[0]!.message : String(error)
      return problem('', message, 'Check the map id, source and content paths with automata check.')
    }
  },
}
