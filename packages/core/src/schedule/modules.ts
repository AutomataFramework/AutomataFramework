import { ordered } from './system-groups.ts'

export function orderedModules<Module extends { name: string; needs?: readonly string[]; after?: readonly string[] }>(
  modules: Module[],
) {
  const names = new Set(modules.map((module) => module.name))
  const nodes = modules.map((module) => {
    for (const dependency of module.needs ?? [])
      if (!names.has(dependency))
        throw Error(`Module "${module.name}" needs "${dependency}". Add "${dependency}" with engine.add().`)
    return {
      module,
      name: module.name,
      before: [],
      after: [...(module.needs ?? []), ...(module.after ?? []).filter((name) => names.has(name))],
    }
  })
  return ordered('modules', nodes).map((node) => node.module)
}
