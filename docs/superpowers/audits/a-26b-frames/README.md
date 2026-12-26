# A-26b follow camera

These captures show the source tree in the commit that adds this record, directly above
`23a2fd4e2f330289f4d36de96053384a8e8b573c`. Independent visual review and owner approval at Gate A are pending.

**Gate A, phone portrait.** The [follow rig](../../../../packages/examples-3d/camera/public/config/follow.json)
keeps its 4.6 m arm at 390 × 844. The whole guard fits, but he occupies a small part of the tall view.
Check whether his silhouette and walking direction are clear enough at this size before changing the framing.

| View | CSS and PNG pixels | WebGPU | WebGL2 |
| --- | --- | --- | --- |
| Phone portrait | 390 × 844 | ![Phone portrait on WebGPU](phone-portrait-webgpu.png) | ![Phone portrait on WebGL2](phone-portrait-webgl2.png) |
| Phone landscape | 844 × 390 | ![Phone landscape on WebGPU](phone-landscape-webgpu.png) | ![Phone landscape on WebGL2](phone-landscape-webgl2.png) |
| Tablet portrait | 768 × 1024 | ![Tablet portrait on WebGPU](tablet-portrait-webgpu.png) | ![Tablet portrait on WebGL2](tablet-portrait-webgl2.png) |
| Tablet landscape | 1024 × 768 | ![Tablet landscape on WebGPU](tablet-landscape-webgpu.png) | ![Tablet landscape on WebGL2](tablet-landscape-webgl2.png) |
| Desktop | 1280 × 720 | ![Desktop on WebGPU](desktop-webgpu.png) | ![Desktop on WebGL2](desktop-webgl2.png) |
| Walking | 1280 × 720 | ![Walking on WebGPU](walking-webgpu.png) | ![Walking on WebGL2](walking-webgl2.png) |
| Post mid-fade | 1280 × 720 | ![Dithered post on WebGPU](post-mid-fade-webgpu.png) | ![Dithered post on WebGL2](post-mid-fade-webgl2.png) |
| Post settled | 1280 × 720 | ![Guard in clear view on WebGPU](post-settled-webgpu.png) | ![Guard in clear view on WebGL2](post-settled-webgl2.png) |

## Reproduce

Captured on macOS 27.0.1, Apple M1, Node 24.22.3, pnpm 10.34.9 and Playwright 1.65.1 with
Chromium 159.0.8154.6. All viewports use touch and device scale 1. Phone and tablet use mobile emulation.
Physical devices still need verification.

1. Run `pnpm install --frozen-lockfile`, `pnpm build` and `node scripts/preview.ts build <empty-output-directory>`.
   Serve the output on localhost.
2. Launch Chromium with [the 3D options](../../../../tests/lib/chromium-3d.ts). Leave WebGPU available for
   the first set. For WebGL2, hide `navigator.gpu` before navigation so Chromium uses ANGLE with SwiftShader.
   Verify each backend with `window.__automata3D.rendererName3D()`.
3. Open `/camera/?rig=follow` in a fresh context at each size. Tap to try, open Settings, select Graphics
   once to reach level 1, go back and start. Leave Vintage active. Capture at rest after 35 ticks.
   The shell retains the camera example’s “Shoulder” label for both rigs.
4. At 1280 × 720 drag left 108 CSS pixels with the guard at x = −3.5 m. At −43.2° the post at x = −2 m
   crosses the sight line. Hold the presented frame when `window.__automata3D.camera.fades.post` reaches
   0.5, then let it reach 0 for the settled picture. The guard should be visible through the dither and
   completely clear in the second picture.
5. Press C to recenter. Once the post is opaque again, press W to walk and capture near x = −0.6 m.
   Run `pnpm test:browser:3d examples-3d --workers=2 --grep=A-26b` for the
   [post and wall journey](../../../../packages/examples-3d/camera/tests/camera.spec.ts).
