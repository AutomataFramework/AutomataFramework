# Shared surface pictures

These 45 pictures are the framework's own work, licensed under MIT. They occupy 1,477,894 bytes.
The one-off command was `node .git/textures.mjs` at `450befd1ecfab83f917eca77ffbe1228858ddb36`.
The pictures are now the source. The conversion script is not part of the package.

All files are 256 by 256 RGBA, with one Sub-filtered IDAT stream. Keep this encoding on export.
Colour uses the generator's sRGB tone bytes with straight alpha. Zero alpha preserves the mortar RGB.
Normals use tangent space with positive Y up. Roughness uses the green channel.

The first eight rows use `tile()`. Colour mixes tone with grout times albedo. Alpha is one minus joint.
Max is the factor for the material file, measured from the largest normal alpha byte after clamping.
Mean is the average decoded roughness after scaling. Clamped counts raw sums above one.
The remaining rows use the Vintage patterns at zero footprint with whole periods and a wrapping
grain lattice of round(62 T) cells. Their roughness is uniform. Canvas and fabric span 16 times
2 pi / 180 metres, asphalt and stucco span 16 / 11 metres. Repeat is the reciprocal of each extent.
Opposite normal samples were averaged at the wood row seam, slate column seam and both seams
of concrete and tile to remove sharp steps across those borders.

| Material | T (m) | Colour B | Normal B | Roughness B | Max | Mean | Clamped |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| brick | 1.76 x 1.4 | 30385 | 16661 | 17606 | 255/255 | 0.89754489 | 729/65536 |
| plaster | 1 x 1 | 17458 | 27574 | 17253 | 219/255 | 0.78614430 | 0/65536 |
| cobble | 1.59 x 1.29 | 72689 | 45914 | 25786 | 234/255 | 0.78450601 | 0/65536 |
| wood | 1.44 x 1.9 | 41090 | 20295 | 29406 | 219/255 | 0.68188178 | 0/65536 |
| iron | 1 x 1 | 33629 | 38062 | 32237 | 131/255 | 0.42009262 | 0/65536 |
| brass | 1 x 1 | 15091 | 15599 | 15301 | 90/255 | 0.28078210 | 0/65536 |
| slate | 1.44 x 1.44 | 25357 | 13502 | 19866 | 154/255 | 0.47119476 | 0/65536 |
| stone | 1.3 x 1.36 | 22437 | 11816 | 16024 | 254/255 | 0.86080276 | 0/65536 |
| concrete | 1.40000000 | 37280 | 107531 | 665 | 0.86 | 0.86 | 0/65536 |
| tile | 1.44000000 | 43687 | 114433 | 665 | 0.31 | 0.31 | 0/65536 |
| shutter | 0.80000000 | 21180 | 63278 | 665 | 0.54 | 0.54 | 0/65536 |
| canvas | 0.55850536 | 28268 | 61572 | 665 | 0.87 | 0.87 | 0/65536 |
| fabric | 0.55850536 | 28268 | 61572 | 665 | 0.95 | 0.95 | 0/65536 |
| asphalt | 1.45454545 | 34170 | 108396 | 665 | 0.92 | 0.92 | 0/65536 |
| stucco | 1.45454545 | 34170 | 108396 | 665 | 0.94 | 0.94 | 0/65536 |

## Brick comparison

The 256 by 256 wall fixture compares the file tint [0.55, 0.29, 0.21] with the original tile
under each light. Vintage uses the generated colour with the same lighting and relief.
Modern uses the original generated material. On Chromium WebGPU and WebGL2 the largest
channel differences were 28 levels under Vintage and 33 under Modern. Mean absolute errors were
2.668 and 2.217 respectively. The test allows 34 levels out of 255 and a mean below 3.
The 1,024 most recessed mortar texels have mask 1/255 at texel centres. Changing tint moved
them by at most one level on either backend. A separate zero-alpha sample keeps the exact RGB.
