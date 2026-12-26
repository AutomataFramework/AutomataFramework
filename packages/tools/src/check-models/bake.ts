import { randomUUID } from 'node:crypto'
import type { Content, Problem, Result } from '@automataframework/core'
import { readFileSync, writeFileSync, existsSync, realpathSync, renameSync, rmSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import type { SceneModule } from './read-model.ts'

type Sampling = { count: number; seed: number; density: { face: number; hands: number } }
type Options = Sampling & { interpolateBindings?: boolean | undefined; names: { names: string } }
type Figure = { model: string; surface: string; bake: Omit<Options, 'names'>; rig: Options['names'] }
export type Baker = {
  bakeModel3D(file: string, bytes: Uint8Array, options: Options): Result<Uint8Array>
  bakeProblems3D(
    file: string,
    bytes: Uint8Array,
    baked: Uint8Array | undefined,
    options: Options,
    texture: boolean,
  ): Problem[]
}
export type BakeRequest = { id?: string | undefined; say(line: string): void }
export function processModels(cwd: string, content: Content, reader: SceneModule, baker: Baker, request?: BakeRequest) {
  const { manifest, files } = content
  const folder = realpathSync(join(cwd, 'public'))
  const read = (path: string) => {
    try {
      return readFileSync(join(folder, path))
    } catch {
      return undefined
    }
  }
  const figures = manifest.content.filter((entry) => entry.kind === 'figure3D')
  const selected = figures.filter((entry) => !request?.id || request.id === entry.id)
  const problems = reader.figureModelProblems3D!({
    ...content,
    manifest: { ...manifest, content: request ? selected : manifest.content },
    readModelBytes: (path) =>
      request && !manifest.assets.some((asset) => asset.path === path) ? undefined : read(path),
  })
  const jobs = selected.map(({ id }) => ({ id, figure: files[id] as Figure, texture: true }))
  const { schema } = reader.figureKinds3D!.figure3D!
  const defaults = schema.parse({ format: 2, id: 'model', kind: 'figure3D', model: 'model' }) as Figure
  for (const asset of manifest.assets) {
    if (
      asset.kind !== 'model3D' ||
      (request?.id && request.id !== asset.id) ||
      figures.some(({ id }) => (files[id] as Figure).model === asset.id)
    )
      continue
    if ((asset.surface ?? 'mesh') !== 'splat') continue
    const source = read(asset.path)
    if (!source) continue
    const result = reader.readModel3D(asset, source)
    if (!result.ok && result.problems[0]?.message === asset.path + ' has no splats in it.')
      jobs.push({ id: asset.id, texture: false, figure: { ...defaults, model: asset.id, surface: 'splat' } })
  }
  if (request?.id && !jobs.length)
    problems.push({
      file: 'automata.json',
      line: 1,
      message: 'Nothing to bake for ' + request.id + '.',
      fix: 'Choose a figure or a splat model.',
    })
  const outputs: { id: string; path: string; count: number; bytes?: Uint8Array }[] = []
  for (const { id, figure, texture } of jobs) {
    const file = manifest.assets.find((asset) => asset.id === figure.model && asset.kind === 'model3D')?.path
    if (!file) continue
    const path = file.replace(/\.glb$/i, '.splat.glb')
    const source = read(file)
    if (!source) continue
    const baked = read(path)
    const options = { ...figure.bake, names: figure.rig }
    for (const issue of baker.bakeProblems3D(file, source, baked, options, texture)) {
      if (issue.file !== file && (request || figure.surface !== 'splat')) continue
      if (!problems.some((p) => p.file === issue.file && p.message === issue.message)) problems.push(issue)
    }
    if (!request || problems.length) continue
    const target = join(folder, path)
    if (
      path === file ||
      relative(folder, realpathSync(dirname(target))).startsWith('..') ||
      (existsSync(target) && realpathSync(target) !== target) ||
      manifest.assets.some((asset) => join(folder, asset.path) === target)
    ) {
      problems.push({
        file,
        line: 1,
        message: 'Cannot write ' + path + '.',
        fix: 'Use a .glb inside public with a separate, unlisted bake.',
      })
      continue
    }
    const result = baker.bakeModel3D(file, source, options)
    if (!result.ok) problems.push(...result.problems)
    else
      outputs.push({ id, path, count: options.count, ...(baked?.equals(result.value) ? {} : { bytes: result.value }) })
  }
  if (!request || problems.length) return problems
  for (const { id, path, count, bytes } of outputs) {
    if (!bytes) request.say(id + ' is already baked.')
    else {
      const target = join(folder, path)
      const temporary = target + '.' + randomUUID()
      try {
        writeFileSync(temporary, bytes, { flag: 'wx' })
        renameSync(temporary, target)
      } catch {
        problems.push({
          file: path,
          line: 1,
          message: 'Cannot write ' + path + '.',
          fix: 'Check the folder permissions.',
        })
        continue
      } finally {
        rmSync(temporary, { force: true })
      }
      request.say(`Baked ${id}: ${count.toLocaleString('en-US')} splats into ${path}.`)
    }
  }
  return problems
}
