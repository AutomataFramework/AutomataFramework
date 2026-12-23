# Pixel pipeline sources

Pinned [unfake.js v1.4.0](https://github.com/jenissimo/unfake.js/tree/663686899e8394dfda25efd7f2a947f008c6f676),
commit 663686899e8394dfda25efd7f2a947f008c6f676. Copyright (c) 2024 unfake.js team.
The adjacent MIT licence covers both the copied JavaScript and the TypeScript ports.
The compiled core, loader, worker, codec and client are gone.

## Changes to browser-tool/lib

- `edge-detect.js` and the repository's `LICENSE` are unchanged.
- `cvfree.js` returns plain width, height and clamped data objects from morph2x2 and cropImageData.
- `utils.js` imports the TypeScript core and calls morphologicalCleanupCvFree directly.
  Removed the browser debug flag, default progress logging, file loading, canvas PNG encoding,
  automatic colour counting and downscaleBlock. alphaBinarization and jaggyCleaner return plain
  objects. Updated the fixed-palette annotation and quantizer comment.
- `pixel.js` imports the TypeScript core and accepts an image directly. The manual scale and palette
  defaults have type annotations. Transparent RGB is cleared before measuring edges. The fallback returns
  a plain image. Removed unused imports, the colour-limit bypass, automatic colour count and automatic detector,
  the adaptive, qvote, median, mode, mean, nearest and unknown method branches, alignment and threshold
  parameters on the core call, and post-downscale quantization. Always quantize first and use dominant
  downscaling. Removed PNG output, timing and date reads, obsolete settings, manifest fields and log text.

## TypeScript in ../core.ts

All ports below use the MIT sources under `crates/unfake-core/src` at the pinned commit.
The grid files first appeared together in [9d75820](https://github.com/jenissimo/unfake.js/commit/9d75820).
The dominant reducer dates to [f2a21a5](https://github.com/jenissimo/unfake.js/commit/f2a21a5).

- `detect/grid.rs` supplies fractional_grid_detect (detectGrid), grid_for_scale and axis_for_period
  (gridForScale), estimate_axis (estimate), phase_and_coherence and is_integer_like (measureAxis),
  dft and dft_mag (transform), Spectrum and fft (spectrum), AxisGrid and Grid cells/bounds
  (boundaries, regular, gridOf). The existing MIT cvfree.js boundarySignals computes edge profiles
  on binary-alpha pixels. Fourier refinement uses arithmetic on real and imaginary pairs.
- `detect/elastic.rs` supplies elastic_bounds (elasticBounds), fit_axis, edge_strength, capture and
  fit_boundaries (fit). The same quarter-pixel lattice, spacing penalty and minimum gain apply.
- `downscale.rs` supplies downscale_grid (downscaleGrid), bound_spans (spans), downscale_bounds
  and downscale_dominant (downscaleBounds). Tied colours follow scan order. A low vote never substitutes
  a mean outside the palette. Binary alpha uses a majority vote. downscale uses a zero-offset integer grid.
- detectTiled and detectLegacy call tiledEdgeDetect and singleRegionEdgeDetect in MIT edge-detect.js.
  cropOffset and morphCleanup call findOptimalCropOffset and morphologicalCleanupCvFree in MIT cvfree.js.
- The synchronous dispatch, worker availability shim, colour conversion, histogram, cuts and fixed-palette
  mapping are new MIT code. The free palette uses Xiaolin Wu, *Efficient Statistical Computations for
  Optimal Color Quantization* (1991), with sparse moments in [Oklab](https://bottosson.github.io/posts/oklab/).
  No code from the previous quantizer was ported.

## SHA-256

The first digest is the upstream file. The second is the file here. Both use LF line endings.

~~~text
LICENSE
  b43ed71072c8ee6e573757f71afaa93835803e4cccf948b72bb6f61db29a2859
  b43ed71072c8ee6e573757f71afaa93835803e4cccf948b72bb6f61db29a2859
edge-detect.js
  ae297c726ed009ecb2a32f4bff65414c70d22d02367ba42862282105edfbc485
  ae297c726ed009ecb2a32f4bff65414c70d22d02367ba42862282105edfbc485
cvfree.js
  abdec424c23ce91e9fc786b87bf427e431107b1dab9c5a1103e3f7f3ce530348
  44d848bd0c4111bdaacc0fae4b0a398e1f5e5812be077ce21157f32e6e8d9c23
utils.js
  ca512495e47dc23ff3cb25939c2f556cfee8bbb9fce63e7c1c5248edc7e60024
  fe9996fba1c659561aceb6bb5415ec67eba55886ec1ea264297f35601a7207e4
pixel.js
  61633e78675707f6d92a0d928f03dd8da0eff04e8766d1850587d89a995db437
  747b6cae9d238706a2e82940418dd22a4703b16b3e19a298a021785b1b6303ce
~~~
