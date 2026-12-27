# M4A.0n owner channels

Blue is free on WebGPU and WebGL2 at 162fac68. Both paths allocate the owner
picture as `rgba8unorm` (four unsigned bytes per pixel). The shared MRT writes
the low and high bytes of the picking ID to red and green, zero to blue and
255 to alpha. The clear has zero alpha. Both picking readers decode only red
and green. Instances and sprites use the same layout.

A figure can therefore write its region byte to blue without changing picking,
adding another attachment or losing the distinction between a draw and a clear.
Draws without regions keep zero in blue.

- [Target format](../../../packages/core/src/render/pictures/formats.ts)
- [MRT binding](../../../packages/core/src/render/programs/manager.ts)
- [Packing and both readers](../../../packages/core/src/render/shaders/owner.ts)
- [Instance output](../../../packages/3d/src/shaders/shared/instances.ts)
- [Sprite output](../../../packages/3d/src/shaders/shared/sprite.ts)
