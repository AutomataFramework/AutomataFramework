import { expect, test } from 'bun:test'
import type { RenderOwner } from '@automataframework/core/render'
import { material3D, plainLook3D } from '../../../src/index.ts'
import { modernLook3D } from '../../../src/modern.ts'
import { vintageLook3D } from '../../../src/vintage.ts'
import { definitionOf, type ViewControls } from '../../../src/look-definition/definition.ts'
import { directionalEnergy3D } from '../../../src/materials/energy.ts'
import glass from '../../../presets/materials/glass.json' with { type: 'json' }
import glow from '../../../presets/materials/glow.json' with { type: 'json' }
import brick from '../../../presets/materials/brick.json' with { type: 'json' }

for (const look of [plainLook3D(), vintageLook3D(), modernLook3D()])
  test(look.name + ' binds stock materials only on an opened owner', async () => {
    const owner = {} as RenderOwner
    const bind = (file: unknown) => look.material(material3D.schema.parse(file), owner)
    expect(() => bind(glass)).toThrow('Open ' + look.name)
    await definitionOf(look)!.load(owner, {} as ViewControls, null)
    expect(() => look.material(material3D.schema.parse(glass), {} as RenderOwner)).toThrow('Open ' + look.name)
    const physical = look.name === 'modern'
    const pane = bind(glass)
    expect(pane.solid).toBe(physical)
    expect(pane.choice.features).toEqual(physical ? ['PHYSICAL'] : [])
    expect(pane.values.slice(16, 23)).toEqual(
      new Float32Array(physical ? [0.39, 0.61, 0.7, 0, 0.1, 0.3, 0] : [0.4, 0.48, 0.51, 0.22, 0.1, 0.02, 0]),
    )
    const wall = bind(brick)
    expect(wall.solid).toBe(true)
    expect(wall.values.slice(20, 23)).toEqual(new Float32Array(physical ? [0.88, 0.85, 0] : [0.89, 0.42, 0]))
    expect(wall.values.slice(25, 27)).toEqual(new Float32Array(brick.repeat))
    expect(wall.values.slice(40)).toEqual(physical ? directionalEnergy3D(0.88) : new Float32Array(40))
    expect(bind(glow).values[22]).toBeCloseTo(physical ? 1.15 : 1.22)
    expect(bind({ ...glow, physical: {} }).values[22]).toBeCloseTo(1.22)
  })
