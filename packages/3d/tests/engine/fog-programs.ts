import type { RenderOwner } from '@automataframework/core/render'

export function fogPrograms(owner: RenderOwner, api: string, local = false) {
  let label = ''
  const shaders = new Map<string, string[]>()
  const { _nodes, _objects } = owner.renderer as unknown as {
    _nodes: { getForCompute(step: unknown): { computeShader: string } }
    _objects: {
      _renderObjects: Set<{
        material: { name: string }
        getNodeBuilderState(): { vertexShader: string; fragmentShader: string }
      }>
    }
  }
  const compute = owner.renderer.compute.bind(owner.renderer)
  owner.renderer.compute = (step, ...args) => {
    const result = compute(step, ...args)
    if (!Array.isArray(step)) shaders.set(label + step.name, [_nodes.getForCompute(step).computeShader])
    return result
  }

  return {
    label(value: string) {
      label = value
    },
    collect() {
      for (const rendered of _objects['_renderObjects']) {
        const { name } = rendered.material
        if (
          local ? name.includes(' local ') : name.includes('froxel') || name.includes('height fog') || name === 'screen'
        ) {
          const { vertexShader, fragmentShader } = rendered.getNodeBuilderState()
          shaders.set(label + 'fog ' + name, [vertexShader, fragmentShader])
        }
      }
    },
    async lines() {
      const lines = await Promise.all(
        [...shaders].map(async ([name, texts]) => {
          const hashes = await Promise.all(
            texts.map(async (text) =>
              new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))).toHex(),
            ),
          )
          return [api, name, hashes.join(' ')].join(' | ')
        }),
      )

      return lines.filter(
        (line) => line.includes('fog') && (!local || line.includes(' local ') || line.includes('fog inject')),
      )
    },
  }
}
