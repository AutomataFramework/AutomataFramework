import { Mesh, OrthographicCamera, type RenderTarget, type WebGPURenderer } from 'three/webgpu'
import { programGeometry } from '../programs/geometry.ts'
import { setInputs, type InputValue } from '../programs/program.ts'
import type { ShaderProgram } from '../contract/types.ts'

/**
 * Draws full-screen steps: one triangle that covers every pixel of a target, or of the canvas for `null`.
 * @param renderer - WebGPU renderer used for the screen pass.
 */
export function screenPass(renderer: WebGPURenderer) {
  const cover = new Mesh(programGeometry('screen'), undefined)
  cover.name = 'full-screen step'
  cover.frustumCulled = false
  // The triangle lies at 0, so the near plane has to be there too.
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 1)
  return {
    draw({ material }: ShaderProgram, target: RenderTarget | null, inputs: Readonly<Record<string, InputValue>> = {}) {
      setInputs(cover, inputs)
      const before = renderer.getRenderTarget()
      renderer.setRenderTarget(target)
      try {
        renderer.render(Object.assign(cover, { material }), camera)
      } finally {
        renderer.setRenderTarget(before)
      }
    },
    destroy() {
      cover.dispatchEvent({ type: 'dispose' })
      cover.geometry.dispose()
    },
  }
}
