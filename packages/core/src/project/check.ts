import { canonicalize } from '../content/canonical.ts'
import type { ResourceUID } from '../fields/uid.ts'
import { contentKey } from '../edits/key.ts'
import { valueAt } from '../edits/place.ts'
import type { ContentFiles } from '../edits/types.ts'
import type { ContentPath } from '../fields/field.ts'
import type { ContentKind, ProjectView } from '../kinds/kind.ts'
import type { ContentProblem } from '../kinds/problems.ts'
import { isObject, type Json } from '../lib/json.ts'
import { fileKind, referenceGraph, referenceProblems, rows, viewOf } from '../references/graph.ts'
import { isPlaced, kindOf, problemsIn, type ProjectKinds } from '../transactions/check.ts'
import { assetTarget, missingAsset, settingsKey, uidIndex, type Assets } from './repair.ts'

type Options = {
  checks?: readonly ((project: ProjectView) => readonly ContentProblem[])[]
  assets?: Assets
  sourceFiles?: ReadonlyMap<string, string>
}

const manifest = 'automata.json'
const mend = 'Run `automata check --write` to repair it.'
const issue = (file: string, path: ContentPath, message: string, fix = mend): ContentProblem => ({
  file,
  path,
  message,
  fix,
})

function rowProblems(files: ContentFiles, assets?: Assets) {
  const problems: ContentProblem[] = []
  const index = uidIndex(files)
  for (const group of index.twice)
    problems.push(issue(group.files[1]!, ['uid'], `uid-twice: ${group.uid} is in ${group.files.join(' and ')}.`))
  const listed = new Set(rows(files).map(({ row }) => row.path))
  for (const list of ['content', 'assets'] as const) {
    const seen = new Set<string>()
    for (const { row, index: position } of rows(files, list)) {
      const { path, id, uid, kind } = row
      const at = (key: string) => [list, position, key]
      if (!uid) problems.push(issue(manifest, at('uid'), `Missing uid for "${id}".`))
      if (seen.has(id))
        problems.push(issue(manifest, at('id'), `The id "${id}" is used twice.`, 'Give each file its own id.'))
      seen.add(id)
      if (list === 'assets') {
        const key = settingsKey(id)
        const settings = valueAt(files.get(key), ['uid'])
        if (uid && settings && uid !== settings)
          problems.push(issue(key, ['uid'], 'uid-changed: ' + key + ' differs from its row in automata.json.'))
        const asset = assets?.get(path)
        const limit = valueAt(files.get(manifest), [...at('budget'), 'bytes'])
        if (assets && !asset) {
          const moved = assetTarget(row, assets)
          problems.push(
            moved
              ? issue(manifest, at('path'), path + ' moved to ' + moved + '.')
              : missingAsset(path, position, assets),
          )
        }
        if (asset?.sha256 && row.sha256 && asset.sha256 !== row.sha256)
          problems.push(issue(manifest, at('sha256'), 'SHA-256 does not match ' + path + '.'))
        if (asset && row.bytes !== undefined && asset.bytes !== row.bytes)
          problems.push(issue(manifest, at('bytes'), 'Byte count does not match ' + path + '.'))
        if (asset && typeof limit === 'number' && asset.bytes > limit)
          problems.push(
            issue(
              manifest,
              at('path'),
              `${path} takes ${asset.bytes} bytes. Its budget is ${limit}.`,
              'Reduce the file size.',
            ),
          )
        continue
      }
      const key = contentKey(path)
      if (!key.ok) problems.push(...key.problems)
      const value = files.get(path)
      if (value === undefined) {
        const candidate = uid && index.files.get(uid as ResourceUID)
        const moved =
          candidate &&
          !index.twice.some((group) => group.uid === uid) &&
          !listed.has(candidate) &&
          fileKind(candidate, files.get(candidate)!) === kind
        problems.push(
          issue(
            manifest,
            at('path'),
            moved ? `${path} moved to ${candidate}.` : `${path} is not there.`,
            moved ? mend : 'Restore the file or correct its path.',
          ),
        )
      } else if (isObject(value)) {
        if (value.kind !== kind)
          problems.push(issue(path, ['kind'], `Expected kind "${kind}".`, 'Match the kind in automata.json.'))
        if (value.id !== id) problems.push(issue(path, ['id'], `The id differs from "${id}" in automata.json.`))
        if (uid && value.uid && value.uid !== uid)
          problems.push(issue(path, ['uid'], `uid-changed: ${path} differs from its row in automata.json.`))
      }
    }
  }
  return problems
}

function placement(file: string, value: Json, kind: ContentKind): ContentProblem[] {
  if (!isPlaced(kind)) return []
  const id =
    kind.name === 'messages' && file.startsWith('messages/')
      ? file.slice('messages/'.length, -5)
      : valueAt(value, ['id'])
  const expected = kind.path.replace('{id}', String(id))
  if (expected === file && (kind.name !== 'messages' || /^messages\/(?:[^/]+\/)?[^/]+\.json$/.test(file))) return []
  return [issue(file, [], `A ${kind.name} file belongs at ${expected}.`, `Move it to ${kind.path}.`)]
}

/**
 * Checks project files and reports content problems.
 * @param files - Project files to validate.
 * @param kinds - Available content definitions.
 * @param options - Additional project checks.
 */
export function checkProject(
  files: ContentFiles,
  kinds: ProjectKinds,
  options: Options = {},
): readonly ContentProblem[] {
  const graph = referenceGraph(files, kinds, options.sourceFiles)
  const project = viewOf(files, graph)
  const problems = rowProblems(files, options.assets)
  for (const [file, value] of files) {
    const key = contentKey(file)
    if (!key.ok) problems.push(...key.problems)
    if (file.startsWith('built/')) continue
    const name = fileKind(file, value)
    const kind = kindOf(file, value, kinds)
    if (name && name !== 'messages' && !valueAt(value, ['uid']))
      problems.push(issue(file, ['uid'], `Missing uid in ${file}.`))
    if (kind) problems.push(...placement(file, value, kind))
    const found = problemsIn(file, value, kind)
    problems.push(...found)
    if (!kind || found.length) continue
    if (JSON.stringify(value) !== JSON.stringify(canonicalize(kind, value)))
      problems.push(issue(file, [], 'This file is not in the standard form.'))
    if (kind.check) {
      const parsed = kind.schema.safeParse(value)
      if (parsed.success) problems.push(...kind.check(parsed.data, project))
    }
  }
  problems.push(...referenceProblems(graph, files))
  for (const check of options.checks ?? []) problems.push(...check(project))
  return problems
}
