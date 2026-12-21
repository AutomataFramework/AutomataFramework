import { createContext, newState, provide, type Game } from '@automataframework/core'
import { camera3D, materialTextures3D, openStage3D } from '@automataframework/3d'
import { vintageBox3D, vintageLook3D } from '@automataframework/vintage-3d'
import { modernLook3D } from '@automataframework/modern-3d'
const at = (x: number, y: number, z: number) => ({ x, y, z })

export async function uploads(look: 'vintage' | 'modern', textures: 'source' | 'palette') {
  const bitmap = await createImageBitmap(await (await fetch('materials/brick.palette.png')).blob(), {
    colorSpaceConversion: 'none',
  })
  const { width, height } = bitmap
  const ctx = new OffscreenCanvas(width, height).getContext('2d')!
  ctx.drawImage(bitmap, 0, 0)
  bitmap.close()
  const brick = { width, height, bytes: new Uint8Array(ctx.getImageData(0, 0, width, height).data.buffer) }
  const source = (byte: number) => ({ width, height, bytes: new Uint8Array(width * height * 4).fill(byte) })
  const selected = materialTextures3D({
    textures: 'source',
    source: { brick: source(103), stone: source(201) },
    palette: { brick },
  })
  const scene = {
    meshes: [vintageBox3D('brick', at(-1, 0, 0), at(1, 1, 1), 1), vintageBox3D('stone', at(0, 0, 0), at(1, 1, 1), 2)],
  }
  const pipeline =
    look === 'vintage'
      ? vintageLook3D({ textures: selected.textures, palette: { brick } })
      : modernLook3D({ materials: selected.materials, palette: { brick } })
  const own = createContext()
  const game: Game<number> = {
    init: () => 0,
    update: (state) => state,
    draw() {
      camera3D({ position3D: at(0, 1, 4), target3D: at(0, 0.5, 0) })
    },
  }
  const hashes: Promise<string>[] = []
  function record(data: unknown) {
    if (data instanceof Uint8Array && data.length === brick.bytes.length)
      hashes.push(crypto.subtle.digest('SHA-256', new Uint8Array(data)).then((hash) => new Uint8Array(hash).toHex()))
  }
  const gl = WebGL2RenderingContext.prototype
  const upload = gl.texImage2D
  gl.texImage2D = new Proxy(upload, {
    apply(target, receiver, args) {
      if (args[1] === 0) record(args[8])
      return Reflect.apply(target, receiver, args)
    },
  })
  const queue = globalThis.GPUQueue?.prototype
  const write = queue?.writeTexture
  if (queue && write)
    queue.writeTexture = new Proxy(write, {
      apply(target, receiver, args) {
        if (!args[0].mipLevel) record(args[1])
        return Reflect.apply(target, receiver, args)
      },
    })
  try {
    const open = openStage3D({ looks: [pipeline], scene })
    const stage = await provide(own, () =>
      open({
        parent: document.body,
        pixelArt: false,
        read: async () => new Blob(),
        manifest: {
          format: 1,
          id: 'ink',
          name: 'Ink',
          languages: ['en'],
          size: [320, 180],
          start: 'play',
          look3D: { preset: look, textures },
          content: [],
          assets: [],
        },
      }),
    )
    try {
      stage.fit(320, 180)
      stage.draw(
        game,
        provide(own, () => newState(game, { players: 1, seed: 7 })),
      )
      const { owner } = await stage.readTargets3D()
      return {
        backend: stage.rendererName3D(),
        drawn: owner.includes(1) && owner.includes(2),
        hashes: await Promise.all(hashes),
      }
    } finally {
      stage.release()
    }
  } finally {
    gl.texImage2D = upload
    if (queue && write) queue.writeTexture = write
  }
}
window.uploads = uploads
