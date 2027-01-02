// The rules for `three` and TSL: each planted mistake fails `pnpm lint` and says what to write instead.
import { expect, test } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const repo = join(import.meta.dir, '..', '..')

function lint(code: string) {
  // Inside a package (under its `node_modules`, which git ignores): the rules cover the packages.
  const folder = mkdtempSync(join(repo, 'packages', 'core', 'node_modules', '.cache-lint-'))
  try {
    const file = join(folder, 'sample.ts')
    writeFileSync(file, code)
    const run = spawnSync(join(repo, 'node_modules', '.bin', 'oxlint'), ['-c', join(repo, '.oxlintrc.json'), file], {
      cwd: repo,
      encoding: 'utf8',
      shell: process.platform === 'win32',
    })
    return { code: run.status ?? -1, said: `${run.stdout}${run.stderr}` }
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
}

for (const [mistake, code, rule, advice] of [
  [
    'a vector that becomes one number',
    "import { screenCoordinate } from 'three/tsl'\nexport const cell = () => screenCoordinate.xy.toUint()\n",
    'whole-vectors',
    'uvec2(value)',
  ],
  [
    'an import of the whole library',
    "import * as library from 'three/webgpu'\nexport const make = () => new library.Scene()\n",
    'named-imports',
    'single names',
  ],
  [
    'an import of the bare entry',
    "import { Scene } from 'three'\nexport const make = () => new Scene()\n",
    'named-imports',
    'three/webgpu',
  ],
  ['an export of the whole library', "export * from 'three/tsl'\n", 'named-imports', 'single names'],
  [
    'an unreviewed addon',
    "import { dotScreen } from 'three/addons/tsl/display/DotScreenNode.js'\nexport { dotScreen }\n",
    'named-imports',
    'single names',
  ],
  [
    'spatial reconstruction outside the upscale pass',
    "import { fsr1 } from 'three/addons/tsl/display/FSR1Node.js'\nexport { fsr1 }\n",
    'named-imports',
    'single names',
  ],
  [
    'motion blur outside the lens pass',
    "import { motionBlur } from 'three/addons/tsl/display/MotionBlur.js'\nexport { motionBlur }\n",
    'named-imports',
    'single names',
  ],
  [
    'a lens effect outside its shader',
    "import { lensflare } from 'three/addons/tsl/display/LensflareNode.js'\nexport { lensflare }\n",
    'named-imports',
    'single names',
  ],
  [
    'rectangle tables outside the area light shader',
    "import { RectAreaLightTexturesLib } from 'three/addons/lights/RectAreaLightTexturesLib.js'\nexport { RectAreaLightTexturesLib }\n",
    'named-imports',
    'single names',
  ],
  [
    'a candidate outside the graph',
    "import { bloom } from 'three/addons/tsl/display/BloomNode.js'\nexport { bloom }\n",
    'named-imports',
    'single names',
  ],
  ['a default import', "import library from 'three/webgpu'\nexport { library }\n", 'named-imports', 'single names'],
  ['a side-effect import', "import 'three/tsl'\n", 'named-imports', 'single names'],
  [
    'an import from an internal path',
    "import { Scene } from 'three/src/scenes/Scene.js'\nexport { Scene }\n",
    'named-imports',
    'three/webgpu',
  ],
  [
    'a shader in WGSL',
    "import { wgslFn } from 'three/tsl'\nexport const one = () => wgslFn('fn one() -> f32 { return 1.; }')\n",
    'no-shader-text',
    'in TSL',
  ],
  [
    'a shader in GLSL',
    "import { glslFn } from 'three/tsl'\nexport const one = () => glslFn('float one() { return 1.; }')\n",
    'no-shader-text',
    'in TSL',
  ],
  [
    'a picture with a colour space',
    "import { SRGBColorSpace, Texture } from 'three/webgpu'\nexport const mark = (picture: Texture) => { picture.colorSpace = SRGBColorSpace }\n",
    'plain-colour',
    'no colour space',
  ],
  [
    'a second place that sets the colour switch',
    "import { ColorManagement } from 'three/webgpu'\nexport const convert = () => { ColorManagement.enabled = true }\n",
    'plain-colour',
    'openRenderOwner',
  ],
] as const)
  test(mistake + ' fails the lint', () => {
    const { code: status, said } = lint(code)
    expect(said).toContain(`shaders(${rule})`)
    expect(said).toContain(advice)
    expect(status).not.toBe(0)
  })

test('single names and whole numbers for a vector pass', () => {
  const { code, said } = lint(
    "import { screenCoordinate, uvec2 } from 'three/tsl'\nimport { Scene } from 'three/webgpu'\nexport const cell = () => uvec2(screenCoordinate.xy)\nexport const make = () => new Scene()\n",
  )
  expect(said).not.toContain('shaders(')
  expect(code).toBe(0)
})
