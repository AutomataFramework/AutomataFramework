import type { WebGPURenderer } from 'three/webgpu'
import { applyStencil } from '@automataframework/core/render'
import type { StencilState3D } from '../../materials/material.ts'

// A studio scene can borrow a material from a different pass. Restore that pass's state even on failure.
export function withStencil(renderer: WebGPURenderer, state: StencilState3D, draw: () => void) {
  const render = renderer.getRenderObjectFunction()
  renderer.setRenderObjectFunction((object, scene, camera, geometry, material, ...rest) => {
    const {
      stencilWrite,
      stencilRef,
      stencilFunc,
      stencilFuncMask,
      stencilWriteMask,
      stencilFail,
      stencilZFail,
      stencilZPass,
    } = material
    try {
      applyStencil(material, state, state.reference)
      render!(object, scene, camera, geometry, material, ...rest)
    } finally {
      Object.assign(material, {
        stencilWrite,
        stencilRef,
        stencilFunc,
        stencilFuncMask,
        stencilWriteMask,
        stencilFail,
        stencilZFail,
        stencilZPass,
      })
    }
  })
  try {
    draw()
  } finally {
    renderer.setRenderObjectFunction(render)
  }
}
