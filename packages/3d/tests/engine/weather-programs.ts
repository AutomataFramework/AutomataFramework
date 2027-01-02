import type { RenderOwner } from '@automataframework/core/render'

export function weatherPrograms(owner: RenderOwner) {
  const shaders = new Map<string, string[]>()
  const { _objects } = owner.renderer as unknown as {
    _objects: {
      _renderObjects: Set<{
        material: { name: string }
        getNodeBuilderState(): { vertexShader: string; fragmentShader: string }
      }>
    }
  }
  return {
    collect() {
      for (const rendered of _objects['_renderObjects']) {
        const { name } = rendered.material
        if (name.includes(' | SNOW | ') || name.includes(' | SHELTER | ') || name.startsWith('weather sheets')) {
          const { vertexShader, fragmentShader } = rendered.getNodeBuilderState()
          shaders.set(name, [vertexShader, fragmentShader])
        }
      }
    },
    async lines(api: string) {
      const rows = await Promise.all(
        [...shaders].map(async ([name, texts]) => {
          const hashes = await Promise.all(
            texts.map(async (text) =>
              new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))).toHex(),
            ),
          )
          return [api, name, hashes.join(' ')].join(' | ')
        }),
      )
      return rows.toSorted()
    },
  }
}
