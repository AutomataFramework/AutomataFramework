import { Box2, Vector2, Vector3, type Texture } from 'three/webgpu'
import type { RenderOwner } from '@automataframework/core/render'

// Three's WebGL copy helper only addresses flat destinations. Preserve its cached bindings.
function copyWebGL({ renderer }: RenderOwner, image: Texture, cube: Texture, size: number) {
  const gl = renderer.getContext() as unknown as WebGL2RenderingContext
  const backend = renderer.backend as unknown as { get(picture: Texture): { textureGPU: WebGLTexture } }
  const texture = (picture: Texture) => backend.get(picture).textureGPU
  const previous = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING)
  const binding = gl.getParameter(gl.TEXTURE_BINDING_CUBE_MAP)
  const source = gl.createFramebuffer()
  try {
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, source)
    gl.framebufferTexture2D(gl.READ_FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture(image), 0)
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, texture(cube))
    for (let face = 0; face < 6; face++)
      gl.copyTexSubImage2D(
        gl.TEXTURE_CUBE_MAP_POSITIVE_X + face,
        0,
        0,
        0,
        (face % 3) * size,
        Math.floor(face / 3) * size,
        size,
        size,
      )
    gl.generateMipmap(gl.TEXTURE_CUBE_MAP)
  } finally {
    gl.bindTexture(gl.TEXTURE_CUBE_MAP, binding)
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, previous)
    gl.deleteFramebuffer(source)
  }
}

export function fillCube(owner: RenderOwner, image: Texture, cube: Texture, size: number) {
  const { renderer } = owner
  renderer.initTexture(cube)
  if (owner.gpu.api === 'webgl2') return copyWebGL(owner, image, cube, size)
  for (let face = 0; face < 6; face++) {
    const start = new Vector2(face % 3, Math.floor(face / 3)).multiplyScalar(size)
    const region = new Box2(start, start.clone().addScalar(size))
    cube.generateMipmaps = face === 5
    renderer.copyTextureToTexture(image, cube, region, new Vector3(0, 0, face))
  }
}
