import type { Camera, Material, Mesh, Object3D, Scene } from 'three/webgpu'
import type {
  DrawState,
  GpuTexture,
  InputValue,
  RenderOwner,
  ShaderChoice,
  ShaderSource,
} from '@automataframework/core/render'
import { attachment } from '../../geometry/attachment.ts'
import type { DrawList } from '../../draw/list.ts'

type Original = { mesh: Mesh; material: Material; inputs: Record<string, InputValue> }
export const rigidDraw = attachment<Mesh, { vertices: Float32Array; inputs: Record<string, InputValue> }>()
const coverage = attachment<Object3D, 'linked' | Original>()
export const pickingDepth = attachment<DrawList, GpuTexture>()

export function ownerDraw(
  owner: RenderOwner,
  mesh: Mesh,
  surface: { rigid?: Float32Array | undefined; linked?: boolean; passState?: DrawState },
  inputs: Record<string, InputValue>,
  shader: ShaderSource,
  choice: ShaderChoice,
) {
  const state = surface.passState
  if (surface.rigid && !state && !surface.linked) rigidDraw.set(mesh, { vertices: surface.rigid, inputs })
  else rigidDraw.delete(mesh)
  if (surface.linked) coverage.set(mesh, 'linked')
  else if (state && (inputs.grow || state.cull !== 'back' || state.depth)) {
    const { stencil } = state
    const { material } = owner.programs.program(shader, choice, { cull: 'back', ...(stencil && { stencil }) })
    coverage.set(mesh, { mesh, inputs, material })
  } else coverage.delete(mesh)
}

function drawOriginal(scene: Scene, render: () => void) {
  const children = scene.children
  const restore: (() => void)[] = []
  try {
    scene.children = children.filter((child) => {
      const change = coverage.get(child)
      if (change === 'linked') return false
      if (change) {
        const { mesh, inputs } = change
        const { material } = mesh
        const grow = inputs.grow
        mesh.material = change.material
        if (grow) inputs.grow = 0
        restore.push(() => {
          mesh.material = material
          if (grow) inputs.grow = grow
        })
      }
      return true
    })
    render()
  } finally {
    scene.children = children
    for (const reset of restore) reset()
  }
}

export function solidOwners(owner: RenderOwner, attachments: string[], depth: string) {
  const { renderer, targets } = owner
  let spare: GpuTexture | undefined
  let originalDepth: GpuTexture | undefined
  return {
    destroy() {
      spare?.destroy()
      originalDepth?.destroy()
    },
    draw(scene: Scene, camera: Camera, draws: DrawList) {
      pickingDepth.delete(draws)
      const children = scene.children
      const render = () => renderer.render(scene, camera)
      if (!children.some((child) => coverage.get(child))) return render()
      const current = renderer.getRenderTarget()!
      const colours = attachments.map((name) => targets.get(name))
      const depthBuffer = targets.get(depth)
      // Match the warmed pipeline layout while leaving the live owner and its history untouched.
      spare ??= owner.texture('owner', targets.get('owner').description)
      const effects = owner.target(
        colours.map((part) => (part.name === 'owner' ? spare! : part)),
        depthBuffer,
      )
      effects.viewport.copy(current.viewport)
      const auto = renderer.autoClear
      try {
        if (children.some((child) => typeof coverage.get(child) === 'object')) {
          // Only a modified base needs separate visibility. Include every prepared solid, even outside the draw list.
          originalDepth ??= owner.texture('original depth', depthBuffer.description)
          const original = owner.target(colours, originalDepth)
          original.viewport.copy(current.viewport)
          renderer.setRenderTarget(original)
          drawOriginal(scene, render)
          pickingDepth.set(draws, originalDepth)
          renderer.setRenderTarget(effects)
          return render()
        }
        const ordered = children.toSorted((a, b) => a.renderOrder - b.renderOrder)
        for (let start = 0; start < ordered.length;) {
          const linked = coverage.get(ordered[start]!) === 'linked'
          let end = start + 1
          while (end < ordered.length && (coverage.get(ordered[end]!) === 'linked') === linked) end++
          scene.children = ordered.slice(start, end)
          renderer.setRenderTarget(linked ? effects : current)
          render()
          renderer.autoClear = false
          start = end
        }
      } finally {
        scene.children = children
        renderer.setRenderTarget(current)
        renderer.autoClear = auto
      }
    },
  }
}
