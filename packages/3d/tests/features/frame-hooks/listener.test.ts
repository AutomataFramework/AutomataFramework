import { testRenderer } from '../../../../../tests/lib/renderer.ts'
import { expect, test } from 'bun:test'
import { createContext, provide, listenFrom3D, takeListener3D } from '@automataframework/core'
import { listenFromShot3D } from '../../../src/stage/listener.ts'
test('CAM-51 a rolled camera supplies its up vector after a game override expires', async () => {
  const own = createContext()
  const renderer = await testRenderer(own)
  provide(own, () => {
    const position3D = { x: 2, y: 1, z: 0 }
    const target3D = { ...position3D, z: -7 }
    const up3D = { x: 1, y: 0, z: 0 }
    const shot = { position3D, target3D, up3D }
    listenFrom3D(renderer, target3D, { x: 0, y: 0, z: 1 }, up3D)
    listenFromShot3D(renderer, shot)
    expect(takeListener3D()?.position3D).toEqual(target3D)
    listenFromShot3D(renderer, shot)
    expect(takeListener3D()).toEqual({ position3D, forward3D: { x: 0, y: 0, z: -1 }, up3D })
  })
})
