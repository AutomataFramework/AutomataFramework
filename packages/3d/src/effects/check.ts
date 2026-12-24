import { closeName, type LinkCheck, type Path, type Problem, type Vector3D } from '@automataframework/core'
import type { EffectFile3D } from './schema.ts'
import { readEffects3D } from './settings.ts'
import {
  componentSource,
  sceneLighting3D,
  type SceneLighting3D,
  type LightArea3D,
  type EffectComponents3D,
} from './lighting.ts'
import { listedPrefabs, resolveScene3D } from '../scene/resolve.ts'
import type { Scene3D, Prefab3D } from '../scene/schema.ts'

const labels = {
  materials: 'material',
  lightings: 'lighting',
  lamps: 'lamp',
  particles: 'particle effect',
  grades: 'grade',
  screens: 'screen',
  levels: 'level',
}
type Kind = keyof typeof labels
type Row = {
  source?: string
  from: string
  field: Path
  to: string
  kind: Kind
  line: number
  issue: [string, string] | undefined
}
type Lookup = (lighting: SceneLighting3D, position: Vector3D) => LightArea3D | undefined
const located = Symbol('located')
const location = Symbol('location')
type Locator = (field: Path) => number
function references(data: Scene3D | EffectFile3D, lineOf: Locator, files: Readonly<Record<string, Prefab3D>> = {}) {
  const rows: Row[] = []
  function add(from: string, field: Path, to: string | undefined, kind: Kind, issue?: [string, string]) {
    if (to) rows.push({ from, field, to, kind, line: lineOf(field), issue })
  }
  if (data.kind === 'effects3D') {
    for (const kind of Object.keys(labels) as Kind[])
      for (const key of Object.keys(data[kind] ?? {})) add(data.id, [kind, key], key, kind)
    for (const [key, value] of Object.entries(data.particles ?? {}))
      add(key, ['particles', key, 'material'], value.material, 'materials')
    for (const [key, value] of Object.entries(data.levels ?? {})) {
      add(key, ['levels', key, 'grade'], value.grade, 'grades')
      add(key, ['levels', key, 'screen'], value.screen, 'screens')
    }
  } else {
    let resolved
    try {
      resolved = resolveScene3D(data, undefined, files)
    } catch {
      return rows
    }
    for (const { id, components, region, model } of resolved.objects) {
      if (!components) continue
      function component(key: string, name: string, to: string | undefined, kind: Kind, issue?: Row['issue']) {
        if (!to) return
        const { source, path } = componentSource(data as Scene3D, files, id, key, name)
        const field = [...path, 'components', key, name]
        const locate = (source as { [location]?: Locator })[location] ?? lineOf
        rows.push({ source: source.id, from: id, field, to, kind, line: locate(field), issue })
      }
      const { lamp3D, material3D, lightArea3D } = components as EffectComponents3D
      component('lamp3D', 'lamp', lamp3D?.lamp, 'lamps')
      const missingModel: Row['issue'] = model ? undefined : [id + ' has material3D but no model.', 'Give it a model.']
      const missingRegion: Row['issue'] = region
        ? undefined
        : [id + ' has lightArea3D but no region.', 'Give it a region, so the game knows where the light is.']
      component('material3D', 'material', material3D?.material, 'materials', missingModel)
      component('lightArea3D', 'lighting', lightArea3D?.lighting, 'lightings', missingRegion)
    }
  }
  return rows
}
export function locateEffects3D(file: object, lineOf: (field: Path) => number) {
  Object.defineProperty(file, location, { value: lineOf, configurable: true })
  if ((file as Scene3D | EffectFile3D).kind !== 'effects3D') return []
  const rows = references(file as EffectFile3D, lineOf)
  Object.defineProperty(file, located, { value: rows, configurable: true })
  return rows
}
export function makeEffectCheck3D(areaAt: Lookup): LinkCheck {
  return {
    kind: 'effects3D',
    locate: locateEffects3D,
    problems({ manifest, files }) {
      const problems: Problem[] = []
      const definitions = new Map<string, string>()
      const merged: EffectFile3D = { format: 1, id: 'effects', kind: 'effects3D' }
      const levels = manifest.content.filter((entry) => entry.kind === 'places').map((entry) => entry.id)
      const prefabs = Object.fromEntries(listedPrefabs({ manifest, files }))
      const paths = new Map(manifest.content.map((item) => [item.id, item.path]))
      const entries = manifest.content
        .filter((entry) => ['effects3D', 'scene3D'].includes(entry.kind) && files[entry.id])
        .map(({ path: file, id }) => {
          const data = files[id] as Scene3D | EffectFile3D
          const rows = (data as { [located]?: Row[] })[located] ?? references(data, () => 1, prefabs)
          return { file, data, rows }
        })
      for (const { file, data, rows } of entries) {
        if (data.kind !== 'effects3D') continue
        for (const { kind, to, field, line } of rows) {
          if (field.length !== 2) continue
          const key = kind + '/' + to
          const first = definitions.get(key)
          if (first)
            problems.push({
              file,
              line,
              message: `Two effects files define the ${labels[kind]} "${to}": ${first} and ${file}.`,
              fix: 'Rename one.',
            })
          else definitions.set(key, file)
          if (kind === 'levels' && manifest.extensions?.includes('levels') && !levels.includes(to)) {
            const near = closeName(to, levels)
            problems.push({
              file,
              line,
              message: `${file} sets a grade for the level "${to}", but the game has no such level.`,
              fix: near ? `Did you mean "${near}"?` : 'Choose a listed level.',
            })
          }
        }
        for (const kind of Object.keys(labels) as Kind[]) Object.assign((merged[kind] ??= {}), data[kind])
      }
      const settings = readEffects3D({ merged })
      for (const { file, data, rows } of entries) {
        let lighting: SceneLighting3D | undefined
        if (data.kind === 'scene3D' && rows.length)
          lighting = sceneLighting3D(resolveScene3D(data, undefined, prefabs), settings)
        for (const { kind, to, from, line, field, issue, source } of rows) {
          if (field.length === 2) continue
          function report(message: string, fix: string) {
            problems.push({ file: source ? (paths.get(source) ?? file) : file, line, message, fix })
          }
          if (issue) report(...issue)
          if (!definitions.has(kind + '/' + to)) {
            const near = closeName(to, Object.keys(settings[kind]))
            report(
              `${from} asks for the ${labels[kind]} "${to}", but no effects file has it.`,
              near ? `Did you mean "${near}"?` : `Define "${to}" under ${kind}.`,
            )
          } else if (kind === 'lamps' && lighting) {
            const lamp = lighting.lamps.find((item) => item.path === from)!
            const area = areaAt(lighting, lamp.position3D)
            if (area?.lighting.mode === 'modern') continue
            const place = area ? `in "${area.path}", which is lit the retro way` : 'outside every light area'
            report(
              `${from} is a lamp, but it stands ${place}.`,
              'Lamps shine only in a modern area. ' +
                (area ? `Move it, or set "mode": "modern" on ${area.name}.` : 'Move it into one.'),
            )
          }
        }
      }
      return problems
    },
  }
}
