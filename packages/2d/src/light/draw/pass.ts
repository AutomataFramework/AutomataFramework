import type { Renderer } from '@automataframework/core'
import {
  filterAccess,
  filterRunner,
  programGeometry,
  screenPass,
  setInputs,
  type GpuTexture,
  type RenderOwner,
  type RenderTexture,
} from '@automataframework/core/render'
import { Mesh, OrthographicCamera, type InstancedBufferGeometry } from 'three/webgpu'
import type { PictureView } from '../../camera/projection.ts'
import type { started } from '../../renderer/renderer.ts'
import { shadowSlots } from './slots.ts'
import { receiver, hasReceiver } from './receiver.ts'
import type { LightQuality2D, Selection } from './frame.ts'
import { uniforms } from '../model/uniforms.ts'
import { lightShader2D } from '../shaders/light.ts'
import { radialShadowShader2D } from '../shaders/map.ts'

export function shadowMap(owner: RenderOwner, caps: LightQuality2D) {
  const { renderer } = owner
  const width = caps.shadowMapWidth
  const height = Math.max(1, caps.maximumShadowLights)
  const strip = owner.texture('radial map', {
    width,
    height,
    format: 'depth24plus',
    filter: 'nearest',
    use: ['read', 'target'],
  })
  const target = owner.target([], strip)
  const size = Math.max(1, 3 * caps.maximumShadowLights * caps.maximumSegments)
  const ends = owner.buffer('radial ends', 'instance', new Float32Array(4 * size), 4)
  const rows = owner.buffer('radial rows', 'instance', new Float32Array(2 * size), 2)
  const geometry = programGeometry('sprite2D') as InstancedBufferGeometry
  geometry.setAttribute('axes', ends.attribute)
  geometry.setAttribute('region', rows.attribute)
  const camera = new OrthographicCamera()
  const mesh = new Mesh(geometry, owner.programs.program(radialShadowShader2D).material)
  mesh.frustumCulled = false
  setInputs(mesh, { rows: height })
  function fill(lights: Selection['rows']) {
    let index = 0
    for (const [row, { light, pieces }] of lights.entries()) {
      for (const { face, low, high, start, end } of pieces) {
        const left = face / 2 - 1
        ends.attribute.setXYZW(index, left + (2 * low) / width, left + (2 * high) / width, start, end)
        rows.attribute.setXY(index++, row, light.radius)
      }
    }
    geometry.instanceCount = index
    ends.attribute.needsUpdate = rows.attribute.needsUpdate = true
  }
  return {
    strip,
    draw(lights: Selection['rows']) {
      if (!lights.length) return
      fill(lights)
      const previous = renderer.getRenderTarget()
      renderer.setRenderTarget(target)
      try {
        if (geometry.instanceCount) renderer.render(mesh, camera)
        else renderer.clear()
      } finally {
        renderer.setRenderTarget(previous)
      }
    },
    destroy() {
      mesh.dispatchEvent({ type: 'dispose' })
      geometry.dispose()
      ends.destroy()
      rows.destroy()
      strip.destroy()
    },
  }
}

export function lightPass(
  stage: ReturnType<typeof started>,
  caps: LightQuality2D,
  grid: () => { width: number; height: number },
  player: Renderer,
) {
  const {
    cards: { owner },
    pixelArt,
  } = stage
  const resize = !pixelArt && caps.lightScale !== 1 ? filterRunner(owner, [], []) : undefined
  let reduced: RenderTexture | undefined
  function scaled(picture: GpuTexture, width: number, height: number) {
    if (!resize) return picture
    if (reduced?.width !== width || reduced.height !== height) {
      reduced?.destroy()
      reduced = owner.renderTexture('light input', { width, height, colour: 'rgba8unorm' })
    }
    const previous = owner.renderer.getRenderTarget()
    try {
      owner.renderer.setRenderTarget(reduced.target)
      resize.draw(
        picture,
        { width, height, tick: stage.frame, milliseconds: player.milliseconds, tickProgress: player.tickProgress },
        filterAccess(player),
      )
      return reduced.texture
    } finally {
      owner.renderer.setRenderTarget(previous)
    }
  }
  const mask = receiver(stage)
  const map = shadowMap(owner, caps)
  const screen = screenPass(owner.renderer)
  const values = uniforms(caps, map.strip)
  let effects: ReturnType<typeof values.update>
  let output: RenderTexture | undefined
  let frame: Selection
  let ground: ReturnType<typeof shadowSlots> | undefined
  let lit = false
  return {
    prepare(next: Selection) {
      frame = next
      lit = hasReceiver(stage)
      if (frame.slots.length) (ground ??= shadowSlots(stage, map.strip, grid)).prepare(frame)
      effects = values.update(frame)
    },
    before() {
      map.draw(frame.rows)
      if (frame.slots.length) ground!.draw(frame)
    },
    after(picture: GpuTexture, view: PictureView) {
      ground?.restore()
      if (!lit) return picture
      const { width, height } = grid()
      if (output?.width !== width || output.height !== height) {
        output?.destroy()
        output = owner.renderTexture('lit stage', { width, height, colour: 'rgba8unorm' })
      }
      const receivers = mask.draw(view, values.planes, { width, height })
      values.inputs.picture = scaled(picture, width, height)
      const features = pixelArt ? ['PIXEL_ART'] : []
      const { spot, soft, cones, filter } = effects
      if (spot) features.push('SPOT')
      if (soft) features.push('SOFT')
      const program = owner.programs.program(
        lightShader2D,
        { features, parameters: { lights: caps.maximumLights } },
        { depth: { test: false, write: false } },
      )
      screen.draw(program, output.target, {
        ...values.inputs,
        ...receivers,
        ...(spot && { cones }),
        ...(soft && { filter }),
      })
      return output.texture
    },
    destroy() {
      ground?.destroy()
      resize?.destroy()
      reduced?.destroy()
      mask.destroy()
      map.destroy()
      output?.destroy()
      screen.destroy()
    },
  }
}
