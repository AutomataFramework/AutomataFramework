import { programGeometry, shaderInput, type ShaderSource } from '@automataframework/core/render'
import {
  GLSLNodeBuilder,
  Mesh,
  NodeMaterial,
  PerspectiveCamera,
  Scene,
  WebGPURenderer,
  WGSLNodeBuilder,
} from 'three/webgpu'

export function modeInputs(source: ShaderSource, features: string[]) {
  return source.inputs.filter((input) => !('mode' in input) || features.includes(String(input.mode)))
}

export function offlineShader(
  source: ShaderSource,
  webgl: boolean,
  features: string[],
  lights = 4,
  geometry: Parameters<typeof programGeometry>[0] = 'sprite2D',
) {
  const renderer = new WebGPURenderer({ forceWebGL: webgl, canvas: { width: 320, height: 180 } as HTMLCanvasElement })
  Object.assign(renderer, { _bindings: undefined })
  Object.assign(renderer.backend, { renderer, extensions: new Set() })
  const inputs = new Map(
    modeInputs(source, features)
      .filter(({ feature }) => !feature || features.includes(feature))
      .map((input) => [input.name, shaderInput(input, { lights }).node]),
  )
  const { position, colour, depth } = source.build({
    input(name) {
      const value = inputs.get(name)
      if (!value) throw Error('Missing ' + name)
      return value
    },
    globals() {
      throw Error('Unexpected global')
    },
    choice: { features, parameters: { lights } },
  })
  const material = new NodeMaterial()
  material.vertexNode = position ?? null
  material.fragmentNode = colour
  material.depthNode = depth ?? null
  const Builder = webgl ? GLSLNodeBuilder : WGSLNodeBuilder
  const builder = new Builder(new Mesh(programGeometry(geometry), material), renderer)
  builder.scene = new Scene()
  builder.camera = new PerspectiveCamera()
  const program = builder as unknown as { build(): void; vertexShader: string; fragmentShader: string }
  program.build()
  return { vertex: program.vertexShader, fragment: program.fragmentShader, inputs }
}
