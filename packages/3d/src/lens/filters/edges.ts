import type { RenderOwner } from '@automataframework/core/render'
import { smaa } from 'three/addons/tsl/display/SMAANode.js'
import type { Texture } from 'three/webgpu'
import { attachment } from '../../geometry/attachment.ts'
import type { RenderNode } from '../../render-graph/types.ts'

type EdgeTextures = {
  _areaTexture: Texture<HTMLImageElement>
  _searchTexture: Texture<HTMLImageElement>
}

function decode(image: HTMLImageElement) {
  if (image.decode) return image.decode()
  return new Promise<void>((resolve, reject) => {
    image.addEventListener('load', () => resolve(), { once: true })
    image.addEventListener('error', reject, { once: true })
  })
}

function edgeTables(areaSource: string, searchSource: string) {
  const area = new Image()
  const search = new Image()
  area.src = areaSource
  search.src = searchSource
  const ready = Promise.all([decode(area), decode(search)]).then(() => {})
  return { area, search, ready }
}

const tables = attachment<RenderOwner, ReturnType<typeof edgeTables>>()

export function edgeTablesReady(owner: RenderOwner): Promise<void> {
  return tables.get(owner)?.ready ?? Promise.resolve()
}

export function edgeNode(source: string): RenderNode {
  let edges: ReturnType<typeof smaa> | undefined
  let disposed = false
  return {
    name: 'edge-aa',
    reads: [source],
    writes: ['edge-aa'],
    build({ read, owner }) {
      edges = smaa(read(source))
      const { _areaTexture: areaTexture, _searchTexture: searchTexture } = edges as typeof edges & EdgeTextures
      // oxlint-disable-next-line unicorn/prefer-add-event-listener -- the constructor sets these callbacks directly.
      areaTexture.image.onload = searchTexture.image.onload = null
      let pair = tables.get(owner)
      if (!pair) {
        pair = edgeTables(areaTexture.image.src, searchTexture.image.src)
        tables.set(owner, pair)
      }
      const { area, search, ready } = pair
      areaTexture.image = area
      searchTexture.image = search
      function upload() {
        if (disposed) return
        areaTexture.needsUpdate = true
        searchTexture.needsUpdate = true
      }
      if (area.complete && area.naturalWidth > 0 && search.complete && search.naturalWidth > 0) upload()
      else void ready.then(upload)
      const { width, height } = owner.targets.get(source).description
      const resize = edges.setSize.bind(edges)
      edges.setSize = () => resize(width, height)
      return { 'edge-aa': edges }
    },
    destroy() {
      disposed = true
      edges?.dispose()
    },
  }
}
