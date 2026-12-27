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

## Region readback

A skinned splat already uses the eight vertex buffers available on the baseline
WebGPU device. Its region shares the centre buffer. The [browser fixture](../../../packages/3d/tests/features/shaders/outline.spec.ts)
checks that the draw still reaches the owner picture and that picking survives.
A flat two-region mesh separates region ink from the depth-normal test.

## Provisional Automata pictures

Each row shows the pinned picture, the shared outline and the absolute RGB
difference at 320 by 180 render pixels. The statue changes 2,040 pixels and the
crate changes 1,938. WebGPU and WebGL2 agree on the resulting palette indices.
The eight Automata tier captures change only the presented picture among the
colour, owner, depth and presentation hashes. The new pictures await independent
visual review at R1.

![Statue and crate before and after shared outlines, with differences at right](m4a-0n/automata.png)

In the courtyard, WebGPU (top) and WebGL2 (bottom) use the same comparison.
One-sided ink leaves the far side of an edge alone and skips depth jumps
inside the same owner. Each backend gives the same picture at all four
Automata tiers. Side-by-side runs of the pinned build and the change also
agree on all four picture hashes at each Vintage and Modern tier.

![Automata courtyard on WebGPU and WebGL2, before, after and absolute difference](m4a-0n/courtyard.png)
