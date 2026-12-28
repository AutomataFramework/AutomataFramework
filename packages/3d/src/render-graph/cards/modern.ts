import { NodeMaterial, QuadMesh, type Scene } from 'three/webgpu'
import { texture } from 'three/tsl'
import type { PassSettings } from '../../appearance/types.ts'
import { bloomDown, modernBloomDown, modernBloomUp } from '../../shaders/modern/meter/bloom.ts'
import { cardComposite } from '../../shaders/modern/screen/cards.ts'
import { screenNode, type Screen } from '../passes/screen.ts'
import { lateCards } from '../late.ts'
import type { FrameView3D } from '../types.ts'

export function bloomChain(
  settings: PassSettings,
  image: string,
  add: (step: Screen, scale: number) => void,
  prefix = '',
) {
  const { bloom } = settings
  let glow = image
  for (let level = 1; level <= bloom; level++) {
    const name = prefix + 'bloom-down-' + level
    add(
      {
        name,
        output: name,
        source: level === 1 && settings.bloomKeys ? bloomDown(settings.bloomKeys) : modernBloomDown,
        inputs: { image: glow },
        choice: { features: level === 1 ? ['PREFILTER'] : [] },
      },
      2 ** -level,
    )
    glow = name
  }
  for (let level = bloom; level >= 1; level--) {
    const name = prefix + 'bloom-up-' + level
    add(
      { name, output: name, source: modernBloomUp, inputs: { image: glow, detail: prefix + 'bloom-down-' + level } },
      2 ** -level,
    )
    glow = name
  }
  return glow
}

export function modernCards(
  after: string,
  scene: Scene,
  settings: PassSettings,
  film: Float32Array,
  measured: boolean,
  deband: boolean,
) {
  return lateCards(after, 'screen', scene, (context) => {
    const { owner } = context
    const { targets, renderer } = owner
    const { hdr, bloom } = settings
    const steps: {
      quad: QuadMesh
      material: NodeMaterial
      output: string
      update?: ((frame: FrameView3D) => void) | undefined
    }[] = []
    const image = 'late-colour'
    function add(screen: Screen, scale?: number) {
      const { output } = screen
      if (scale) targets.add(output, { format: 'rgba16float', scale, filter: 'linear' })
      const step = screenNode(screen)
      const material = new NodeMaterial()
      material.depthTest = material.depthWrite = false
      material.fragmentNode = step.build({ ...context, read: (name) => texture(targets.get(name).texture) })[output]!
      if (!scale) material.transparent = material.premultipliedAlpha = true
      steps.push({ quad: new QuadMesh(material), material, output, update: step.update })
    }
    function prepare() {
      targets.add(image, { format: hdr ? 'rgba16float' : 'rgba8unorm', filter: 'linear' })
      const glow = hdr && bloom ? bloomChain(settings, image, add, 'late-') : undefined
      add({
        name: 'late-composite',
        output: 'screen',
        source: cardComposite,
        inputs: { image, film, ...(glow && { glow }), ...(hdr && measured && { meter: 'meter' }) },
        choice: {
          features: [
            ...(hdr ? ['HDR'] : []),
            ...(glow ? ['BLOOM'] : []),
            ...(hdr && measured ? ['METER'] : []),
            ...(hdr && deband ? ['DEBAND'] : []),
          ],
        },
      })
    }
    return {
      draw(camera, frame) {
        if (!steps.length) prepare()
        renderer.setRenderTarget(owner.target([targets.get(image)], targets.get('depth')))
        // Over blending leaves the uncovered fraction in alpha. Keep the scene depth intact.
        renderer.setClearColor(0, 1)
        renderer.clear(true, false, false)
        renderer.render(scene, camera)
        for (const { quad, output, update } of steps) {
          update?.(frame)
          renderer.setRenderTarget(owner.target([targets.get(output)]))
          quad.render(renderer)
        }
        return 1 + steps.length
      },
      destroy() {
        for (const { material } of steps) material.dispose()
      },
    }
  })
}
