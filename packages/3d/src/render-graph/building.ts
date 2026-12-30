export let buildingNode: string | undefined

export function building<Result>(name: string, build: () => Result) {
  const previous = buildingNode
  buildingNode = name
  try {
    return build()
  } finally {
    buildingNode = previous
  }
}
