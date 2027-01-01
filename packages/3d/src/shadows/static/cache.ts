import { AlwaysDepth, NodeMaterial, QuadMesh, type Mesh, type Scene } from 'three/webgpu'
import { texture, vec4 } from 'three/tsl'
import type { RenderOwner } from '@automataframework/core/render'
import { depthLayers } from '../../render-graph/building.ts'
import { cascadeOffset } from '../../shaders/shared/shadows/layout.ts'

const minimumCosine = Math.cos(Math.PI / 1800)

// Compare with the last rendered picture so small changes accumulate.
export function cascadeHistory(size: number) {
  let previous: Float32Array | undefined
  let revision = ''
  function changed(matrix: Float32Array, key: string) {
    if (!previous || key !== revision) return true
    for (const row of [0, 1, 2]) {
      let product = 0,
        before = 0,
        after = 0
      for (const column of [0, 4, 8]) {
        const index = row + column
        product += previous[index]! * matrix[index]!
        before += previous[index]! ** 2
        after += matrix[index]! ** 2
      }
      if (before <= 0 || after <= 0) return true
      if (product < (minimumCosine - 1e-12) * Math.sqrt(before * after)) return true
      if (Math.abs(Math.sqrt(before / after) - 1) * size >= 1) return true
    }
    for (const index of [12, 13, 14]) {
      const step = index === 14 ? 0.5 : 2
      if (Math.abs(previous[index]! - matrix[index]!) * size >= step) return true
    }
    return false
  }
  return (matrix: Float32Array, key: string) => {
    if (!changed(matrix, key)) return false
    previous = matrix.slice()
    revision = key
    return true
  }
}

function attributeVersion(attribute: Mesh['geometry']['attributes'][string] | undefined) {
  return attribute && ('version' in attribute ? attribute.version : attribute.data.version)
}

export function cacheCascades(owner: RenderOwner, lights: Float32Array) {
  return (scene: Scene, layer: number, width: number) => {
    const { renderer } = owner
    const depth = owner.texture('static sun ' + layer, {
      width,
      height: width,
      format: 'depth24plus',
      use: ['target', 'read'],
    })
    const target = owner.target([], depth)
    const copyMaterial = new NodeMaterial()
    copyMaterial.depthFunc = AlwaysDepth
    copyMaterial.depthNode = texture(depth.texture).r
    copyMaterial.fragmentNode = vec4(0)
    copyMaterial.colorWrite = false
    const copy = new QuadMesh(copyMaterial)
    const changed = cascadeHistory(width)
    const start = cascadeOffset(layer)
    const matrix = lights.subarray(start, start + 16)
    depthLayers.set(scene, {
      staticCasters: 0,
      render(camera) {
        const atlas = renderer.getRenderTarget()
        const clear = renderer.autoClear
        const casters = scene.children as Mesh[]
        const fixed = casters.filter((mesh) => mesh.userData.fixed)
        const key = fixed
          .map(({ geometry, material, userData }) =>
            [
              geometry.id,
              attributeVersion(geometry.attributes.position),
              attributeVersion(geometry.index ?? undefined),
              geometry.drawRange.start,
              geometry.drawRange.count,
              Array.isArray(material) ? material.map((part) => part.id) : material.id,
              userData.revision,
            ].join('/'),
          )
          .join(',')
        const redraw = changed(matrix, key)
        this.staticCasters = redraw ? fixed.length : 0
        try {
          if (redraw) {
            for (const mesh of casters) mesh.visible = !!mesh.userData.fixed
            renderer.setRenderTarget(target)
            renderer.autoClear = true
            renderer.render(scene, camera)
          }
          renderer.setRenderTarget(atlas)
          renderer.autoClear = clear
          copy.render(renderer)
          renderer.autoClear = false
          for (const mesh of casters) mesh.visible = !mesh.userData.fixed
          if (fixed.length < casters.length) renderer.render(scene, camera)
          return Number(redraw) + 1 + Number(fixed.length < casters.length)
        } finally {
          for (const mesh of casters) mesh.visible = true
          renderer.setRenderTarget(atlas)
          renderer.autoClear = clear
        }
      },
      destroy() {
        depthLayers.delete(scene)
        copyMaterial.dispose()
        depth.destroy()
      },
    })
  }
}
