// An oxlint plugin with the rules for `three` and its shader language TSL (section 5.5 of the refactor spec, and the
// colour rules of section 5.3). A mistake that these rules name is one that no backend reports.

type Name = { type: string; name?: string; value?: unknown }
type Specifier = { type: string; imported?: Name }
type Node = {
  source?: { value?: unknown } | null
  specifiers?: Specifier[]
  callee?: { type: string; property?: Name; computed?: boolean }
  left?: { type: string; object?: Name; property?: Name }
  name?: string
}
type Context = { filename: string; report(problem: { node: unknown; message: string }): void }

const isLibrary = (node: Node) => /^three(?:\/|$)/.test(String(node.source?.value))

const namedImports = {
  meta: { type: 'problem', docs: { description: 'Names come from three/webgpu and three/tsl, one by one.' } },
  create(context: Context) {
    const message = 'Import single names from three/webgpu or three/tsl. A whole import adds the library to every game.'
    const check = (node: Node) => {
      if (!isLibrary(node)) return
      const entry = node.source?.value
      const named =
        node.specifiers?.length &&
        node.specifiers.every(({ type }) => type === 'ImportSpecifier' || type === 'ExportSpecifier')
      const file = context.filename.replaceAll('\\', '/')
      const lens =
        (file.endsWith('packages/3d/src/shaders/screen/lens.ts') &&
          /^three\/addons\/tsl\/display\/(ChromaticAberration|Lensflare)Node\.js$/.test(String(entry))) ||
        (file.endsWith('packages/3d/src/lens/upscale/spatial.ts') &&
          entry === 'three/addons/tsl/display/FSR1Node.js') ||
        (file.endsWith('packages/3d/src/lens/filters/edges.ts') && entry === 'three/addons/tsl/display/SMAANode.js')
      const effect =
        file.endsWith('packages/3d/src/render-graph/stages/candidates.ts') &&
        /^three\/addons\/tsl\/display\/(GTAO|GaussianBlur|TRAA|Bloom)Node\.js$/.test(String(entry))
      const indirect =
        file.endsWith('packages/3d/src/global-light/screen/bounce.ts') &&
        /^three\/addons\/tsl\/display\/(SSGI|Denoise)Node\.js$/.test(String(entry))
      const motion =
        file.endsWith('packages/3d/src/lens/motion/blur.ts') && entry === 'three/addons/tsl/display/MotionBlur.js'
      const lighting =
        (file.endsWith('packages/3d/src/render-graph/stages/lighting/clustered.ts') &&
          entry === 'three/addons/lighting/ClusteredLighting.js') ||
        (file.endsWith('packages/3d/src/shaders/physical/lighting/tables.ts') &&
          entry === 'three/addons/lights/RectAreaLightTexturesLib.js' &&
          node.specifiers?.every(({ imported }) => imported?.name === 'RectAreaLightTexturesLib'))
      if (
        !named ||
        (entry !== 'three/webgpu' && entry !== 'three/tsl' && !lens && !effect && !indirect && !motion && !lighting)
      )
        context.report({ node, message })
    }
    return {
      ImportDeclaration: check,
      ExportNamedDeclaration: check,
      ExportAllDeclaration: (node: Node) => isLibrary(node) && context.report({ node, message }),
      ImportExpression(node: Node) {
        const decoder =
          context.filename.replaceAll('\\', '/').endsWith('packages/3d/src/environment/loaders.ts') &&
          /^three\/addons\/loaders\/(HDR|EXR)Loader\.js$/.test(String(node.source?.value))
        if (isLibrary(node) && !decoder) context.report({ node, message })
      },
    }
  },
}

const noShaderText = {
  meta: { type: 'problem', docs: { description: 'A shader is TSL, never a text in WGSL or GLSL.' } },
  create(context: Context) {
    return {
      Identifier(node: Node) {
        if (node.name !== 'wgslFn' && node.name !== 'glslFn') return
        const message = `${node.name} takes a text in one language, and the other backend then needs a second one. Write the function in TSL.`
        context.report({ node, message })
      },
    }
  },
}

const wholeVectors = {
  meta: { type: 'problem', docs: { description: 'A vector becomes whole numbers with uvec2(value) or ivec2(value).' } },
  create(context: Context) {
    return {
      CallExpression(node: Node) {
        const name = node.callee?.property?.name
        if (name !== 'toUint' && name !== 'toInt') return
        const [one, many] = name === 'toUint' ? ['uint', 'uvec2'] : ['int', 'ivec2']
        const message = `.${name}() of a vector gives one number, and no backend says so. Write ${many}(value) for a vector and ${one}(value) for a number.`
        context.report({ node, message })
      },
    }
  },
}

const plainColour = {
  meta: { type: 'problem', docs: { description: 'The library converts no colour.' } },
  create(context: Context) {
    return {
      Identifier(node: Node) {
        if (node.name === 'SRGBColorSpace')
          context.report({
            node,
            message: 'A picture carries no colour space, so that its bytes reach a shader as they are.',
          })
      },
      AssignmentExpression(node: Node) {
        const { object, property } = node.left ?? {}
        if (object?.name !== 'ColorManagement' || property?.name !== 'enabled') return
        if (context.filename.replaceAll('\\', '/').endsWith('/packages/core/src/render/owner/owner.ts')) return
        const message = 'openRenderOwner turns ColorManagement off for the whole library. Nothing else sets it.'
        context.report({ node, message })
      },
    }
  },
}

export default {
  meta: { name: 'shaders' },
  rules: {
    'named-imports': namedImports,
    'no-shader-text': noShaderText,
    'whole-vectors': wholeVectors,
    'plain-colour': plainColour,
  },
}
