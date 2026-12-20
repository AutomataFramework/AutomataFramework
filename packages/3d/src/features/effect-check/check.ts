import { closeName, type LinkCheck, type Path, type Problem, type RulesFile } from '@automataframework/core'
import type { EffectFile3D } from '../effect-schema/schema.ts'
import { readEffects3D } from '../effect-settings/settings.ts'
import * as scene from '../effect-scene/lighting.ts'
import { resolveScene3D } from '../scene-resolve/resolve.ts'
import type { Scene3D } from '../scene-schema/schema.ts'
const labels = {
  materials: 'material',
  lightings: 'lighting',
  lamps: 'lamp',
  particles: 'particle effect',
  grades: 'grade',
  screens: 'screen',
  levels: 'level',
}
type Step = { steps?: Step[]; then?: RulesFile['rules'][number]['then'] }
type File = Scene3D | EffectFile3D | RulesFile | { kind: 'sequence'; id: string; steps: Step[] }
type Kind = keyof typeof labels
type Issue = [string, string] | undefined
type Row = { from: string; field: Path; to: string; kind: Kind | 'objects'; line: number; issue: Issue }
type Lighting = scene.SceneLighting3D
type Lookup = (lighting: Lighting, position: Lighting['lamps'][number]['position3D']) => scene.LightArea3D | undefined
const located = new WeakMap<object, Row[]>()
function references(data: File, lineOf: (field: Path) => number) {
  const rows: Row[] = []
  function add(from: string, field: Path, to: string | undefined, kind: Row['kind'], issue?: Issue) {
    if (to) rows.push({ from, field, to, kind, line: lineOf(field), issue })
  }
  function actions(from: string, step: Step, path: Path) {
    step.steps?.forEach((child, index) => actions(from, child, [...path, 'steps', index]))
    for (const [index, action] of (step.then ?? []).entries()) {
      if (action.type !== 'custom' || action.name !== 'effect-3d') continue
      const { effect, at } = action.params ?? {}
      const base = [...path, 'then', index, 'params']
      if (typeof effect === 'string') add(from, [...base, 'effect'], effect, 'particles')
      if (typeof at === 'string') add(from, [...base, 'at'], at, 'objects')
    }
  }
  if (data.kind === 'rules') data.rules.forEach((rule, i) => actions(`The rule "${rule.id}"`, rule, ['rules', i]))
  else if (data.kind === 'sequence') actions(`The sequence "${data.id}"`, data, [])
  else if (data.kind === 'effects3D') {
    for (const kind of Object.keys(labels) as Kind[])
      for (const key of Object.keys(data[kind] ?? {})) add(data.id, [kind, key], key, kind)
    for (const [key, value] of Object.entries(data.particles ?? {}))
      add(key, ['particles', key, 'material'], value.material, 'materials')
    for (const [key, value] of Object.entries(data.levels ?? {})) {
      add(key, ['levels', key, 'grade'], value.grade, 'grades')
      add(key, ['levels', key, 'screen'], value.screen, 'screens')
    }
  } else {
    const paths = scene.componentPaths3D(data)
    let objects
    try {
      objects = resolveScene3D(data).objects
    } catch {
      return rows
    }
    for (const { id, components, region, model } of objects) {
      add(id, ['objects', id], id, 'objects')
      if (!components) continue
      const base = paths.get(components)!
      const { lamp3D, material3D, lightArea3D } = components as scene.EffectComponents3D
      add(id, [...base, 'lamp3D', 'lamp'], lamp3D?.lamp, 'lamps')
      const missingModel: Issue = model ? undefined : [id + ' has material3D but no model.', 'Give it a model.']
      const missingRegion: Issue = region
        ? undefined
        : [id + ' has lightArea3D but no region.', 'Give it a region, so the game knows where the light is.']
      add(id, [...base, 'material3D', 'material'], material3D?.material, 'materials', missingModel)
      add(id, [...base, 'lightArea3D', 'lighting'], lightArea3D?.lighting, 'lightings', missingRegion)
    }
  }
  return rows
}
export function locateEffects3D(file: object, lineOf: (field: Path) => number) {
  const rows = references(file as File, lineOf)
  located.set(file, rows)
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
      const entries = manifest.content
        .filter((entry) => ['effects3D', 'scene3D', 'rules', 'sequence'].includes(entry.kind) && files[entry.id])
        .map(({ path: file, id }) => {
          const data = files[id] as File
          return { file, data, rows: located.get(data) ?? references(data, () => 1) }
        })
      for (const { file, data, rows } of entries) {
        if (data.kind === 'effects3D')
          for (const kind of Object.keys(labels) as Kind[]) Object.assign((merged[kind] ??= {}), data[kind])
        for (const { kind, to, field, line } of rows) {
          if (field.length !== 2) continue
          const key = kind + '/' + to
          const first = definitions.get(key)
          definitions.set(key, first ?? file)
          if (kind === 'objects') continue
          if (first) {
            const message = `Two effects files define the ${labels[kind]} "${to}": ${first} and ${file}.`
            problems.push({ file, line, message, fix: 'Rename one.' })
          }
          if (kind === 'levels' && manifest.extensions?.includes('levels') && !levels.includes(to)) {
            const message = `${file} sets a grade for the level "${to}", but the game has no such level.`
            const near = closeName(to, levels)
            const fix = near ? `Did you mean "${near}"?` : 'Choose a listed level.'
            problems.push({ file, line, message, fix })
          }
        }
      }
      const settings = readEffects3D({ merged })
      for (const { file, data, rows } of entries) {
        let lighting: Lighting | undefined
        if (data.kind === 'scene3D' && rows.length) lighting = scene.sceneLighting3D(resolveScene3D(data), settings)
        for (const { kind, to, from, line, field, issue } of rows) {
          if (field.length === 2) continue
          function report(message: string, fix: string) {
            problems.push({ file, line, message, fix })
          }
          if (issue) report(...issue)
          if (!definitions.has(kind + '/' + to)) {
            if (kind === 'objects') {
              report(`${from} names "${to}", but no scene has that object.`, 'Use a scene object path.')
              continue
            }
            const request = kind === 'particles' ? 'plays the effect' : 'asks for the ' + labels[kind]
            const near = closeName(to, Object.keys(settings[kind]))
            const fix = near ? `Did you mean "${near}"?` : `Define "${to}" under ${kind}.`
            report(`${from} ${request} "${to}", but no effects file has it.`, fix)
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
