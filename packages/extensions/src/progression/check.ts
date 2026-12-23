import type { Extension } from '@automataframework/core'
import { placed, images, parameter } from '../lib/check.ts'
import { type SkillsFile, skillsProblems } from './skills.ts'
import { itemIds } from '../items/check.ts'
export const check: NonNullable<Extension['check']> = {
  files(files, manifest) {
    const ids = itemIds(files)
    return files.flatMap((file) => {
      if (file.kind !== 'skills') return []
      const data = file.value as SkillsFile
      return placed(file, skillsProblems(data, ids, images(manifest)))
    })
  },
  *triggers(file) {
    if (file.kind !== 'skills') return
    for (const { id } of (file.value as SkillsFile).nodes) yield `skill.${id}`
  },
  *words(file) {
    if (file.kind !== 'skills') return
    const data = file.value as SkillsFile
    for (const row of data.nodes) {
      yield row.name
      if (row.says) yield row.says
    }
  },
  action(name, params, files) {
    const missing = (key: string, kind: string, fix: string) =>
      parameter(key, `No ${kind} named "${params[key]}" is listed.`, fix)
    if (
      name === 'skills.unlock' &&
      !files.some(
        (file) => file.kind === 'skills' && (file.value as SkillsFile).nodes.some((node) => node.id === params['id']),
      )
    )
      return missing('id', 'skill', 'Use a node from a listed skills file.')

    return []
  },
}
