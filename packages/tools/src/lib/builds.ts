import { posix, relative, sep, win32 } from 'node:path'
import type { BuildStep, ToolContext } from './tool-module.ts'

function key(path: string) {
  const clean = posix.normalize(path.replaceAll('\\', '/')).replace(/\/$/, '')
  if (!path || !clean || win32.isAbsolute(path) || /^[a-z]:/i.test(path) || clean === '..' || clean.startsWith('../'))
    throw Error('Outside the project: ' + path)
  return process.platform === 'win32' ? clean.toLowerCase() : clean
}
function inside(file: string, folder: string) {
  return folder === '.' || file === folder || file.startsWith(folder + '/')
}
function watches(step: BuildStep, path: string) {
  return (
    step.watch.some((folder) => inside(path, key(folder))) && !step.outputs.some((folder) => inside(path, key(folder)))
  )
}

export function validateBuilds(steps: readonly BuildStep[]) {
  const done = new Set<BuildStep>()
  function visit(step: BuildStep, chain: BuildStep[]) {
    if (done.has(step)) return
    if (chain.includes(step))
      throw Error('Build cycle: ' + [...chain.slice(chain.indexOf(step)), step].map((item) => item.name).join(' -> '))
    const outputs = step.outputs.map(key)
    step.watch.forEach(key)
    for (const other of steps) {
      if (other === step) continue
      if (
        outputs.some(
          (output) =>
            watches(other, output) ||
            other.watch.some((folder) => inside(key(folder), output) && watches(other, key(folder))),
        )
      )
        visit(other, [...chain, step])
    }
    done.add(step)
  }
  for (const step of steps) visit(step, [])
}

export async function runBuilds(steps: readonly BuildStep[], context: ToolContext, changed: readonly string[] = []) {
  let ran = false
  for (const step of steps) {
    try {
      const inputs = changed.filter((path) => watches(step, key(path)))
      if (changed.length && !inputs.length) continue
      // oxlint-disable-next-line no-await-in-loop -- later steps read earlier outputs
      const result = await step.run(inputs, context)
      if (!result.ok) throw Error(JSON.stringify(result.data) ?? 'failed')
      for (const file of result.files ?? []) {
        if (!step.outputs.some((folder) => inside(key(file), key(folder))))
          throw Error(file + ' is outside its outputs.')
      }
      ran = true
    } catch (error) {
      throw Error('Build step ' + step.name + ': ' + String(error), { cause: error })
    }
  }
  return ran
}

export type BuildWatcher = {
  on(event: 'all', listener: (event: string, file: string) => void): unknown
}
export function watchBuilds(
  watcher: BuildWatcher,
  steps: readonly BuildStep[],
  context: ToolContext,
  reload: () => void,
) {
  let pending = Promise.resolve()
  watcher.on('all', (event, file) => {
    if (!['change', 'add', 'unlink'].includes(event)) return
    const path = relative(context.folder, file).split(sep).join('/')
    if (!path || path === '..' || path.startsWith('../') || win32.isAbsolute(path)) return
    pending = pending
      .then(async () => {
        if (await runBuilds(steps, context, [path])) reload()
      })
      .catch((error) => context.say(String(error)))
  })
}
