# M4A.0q2 look captures

The [frame index](../README.md) links 45 stills and 12 motion strips. All 57 pictures await independent visual review and owner approval.

## Read the evidence

Each named JSON file holds the Chromium request, applied look, renderer, adjustments, rain growth, final draw trace and SHA-256 of the presented RGBA bytes. Find the same name in the `mixes` section of the [frame record](../../../../../tests/characterization/frames-m4a-0.snap). These first captures have no predecessor.

The [Apple WebKit 27.2 summary](webkit.json) gives the corresponding hashes and counts of matching fields. Chromium 159.0.8154.6 used `webgpu` and WebKit used `webgpu`. Both passed all 57 cases with zero console or page errors. Each picture was opaque and non-uniform, had a positive draw count and kept the requested lighting and atmosphere. No adjustment lowered lighting. The full Chromium repeat matched 57 of 57 RGBA hashes on the same Mac. Between browsers, 0 of 57 images had identical RGBA bytes.

The capture driver draws and copies each motion pose in its own animation frame. Copying every pose in one browser frame produced 30 copies of the first tile on WebKit. Both browsers now have 24 distinct views across the walk, turn and moving crossing, plus six distinct settled views. A settled view may match the moving view at the same pose.

The external review packet keeps each PNG beside its full JSON record under `chromium/` or `webkit/`. The manifest gives both file and pixel hashes. Each PNG stores unfiltered, uncompressed 8-bit RGBA rows. The public repository keeps only the records and hashes.

## Reproduce the captures

Run each command separately. Copy both test output directories named `q2/` into a browser-specific folder before the next command clears the test output. Repeat the first command to check Chromium determinism.

```sh
pnpm test:browser --workers=1 --retries=0 packages/3d/tests/fixtures/mixes/record.spec.ts
pnpm test:browser:3d:webkit --workers=1 --retries=0 packages/3d/tests/fixtures/mixes/record.spec.ts
```

Compare the decoded, row-major RGBA bytes with `presented`. The trace describes the last draw of a strip. Read the six columns from left to right, starting with the walk, then two rows of turns, then moving and settled views of the same shadow crossing.
