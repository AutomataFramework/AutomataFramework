# Compare figure surfaces

Open [the glass example](/figure/?surface=splat&glass) and turn the camera halfway around the pair. The red and blue splats overlap between the figures. The nearer colour dominates. At Low, a fixed pattern of pixels shows the background through the glass.

The [figure gallery](/figure/) opens on the **Dressed** pair in **Splats** mode with vintage lighting. Choose **Face & hands** under **View**. Drag to turn the figures and watch the outlines as they approach the edge of the picture. Double-tap to centre them again.

Open [the dressed meshes](/figure/?surface=mesh) and choose **Face & hands**. Turn the pair slowly.
Watch the fine wisps move with the outer locks near the hair tips. The upper and lower lashes should meet the painted lids and fade as they turn edge-on.
Return to **Front** and check that the wisps stay dark against the crown and ears. Switch to **Splats** to compare the baked hair.

## Strand motion

Watch the Keeper's hair and the Watchman's coat in [alternating crosswinds](/figure/?surface=mesh&gust). The wind blows from the side, then from behind, then stops. Turn on reduced motion to hold the hair and hems still.

For the motion record, run `STRAND_CAPTURE=all pnpm test:browser strands.spec.ts --project=small-phone` and `STRAND_CAPTURE=all pnpm test:browser:3d:webkit strands.spec.ts` on the review Mac with FFmpeg available. Set `STRAND_CAPTURE` to a single item such as `H8` to repeat it. Set `STRAND_LOOK` to plain, vintage or modern and `STRAND_QUALITY` to low, medium, high or ultra. Each take writes the seed, cast, inputs, framing and samples alongside its 60 and 30 fps clips. Without a capture setting the journey checks H1, H13 and H14 without encoding video.

Set `STRAND_CAPTURE=legacy-vs-new` to compare the bareheaded pair (H1), fitted hat (H8), raised collar (H9) and bareheaded cheek and temple clearance (H11). Select one take with `STRAND_CAPTURE=legacy-vs-new:H11` or list takes in playback order with `STRAND_CAPTURE=legacy-vs-new:H1,H8,H9,H11`.

Each clip shows both solvers side by side. The legacy solver on the left uses the crosswind component it supports. The graded solver on the right also takes rear wind. Both runs use the same fitted mesh, camera and pose log.

In H9, check the base of the collar as the head turns. In H11, watch the lapels and sleeve edges through the running turn at ticks 184 to 202. The jacket should stay over the shirt and arms at both draw rates.

## Other outfits

Open [the bare meshes](/figure/?pair=bare&surface=mesh) or switch **Pair** to change outfits. Use **Surface** to switch between **Mesh** and **Splats**, or choose **Compare** to see both side by side. Watch the sleeves while the cloth moves. Check that Keeper’s belt and Watchman’s shoulder strap follow the coats beneath them.

Turn the camera behind the pair during a jump. The sleeves should cover the fabric beneath them while leaving the wrists visible.

To check the authored pair for gaps, pass each mesh and its baked splats to `findLayerLeaks(mesh, splats, { width: 'auto' })`. At 64 × 128, even a single exposed pixel qualifies. Pass the same dimensions to `leakProblems` for repair suggestions.

For a custom RGBA skin, paint the features you want to keep and leave the rest transparent. With `"skin": "#885533"`, transparent lips and eyes take the same dye as the cheeks.

Open a close-up of [joy](/figure/?expression=joy) or [surprise](/figure/?expression=surprise&figure=automata-girl).
Change `expression` to `neutral`, `anger`, `sorrow`, `fear` or `disgust` to compare the brows, lids, cheeks and mouth.

The gallery bakes 48,000 splats for each bare figure from the bundled mesh, with extra samples around the eyes and mouth. Portraits use the figure’s own splats. Choose `keeper` (the default), `watchman`, `automata-girl` or `automata-boy` with `figure`.
Try [sideways gaze](/figure/?expression=joy&gaze=-0.4), [a head turn](/figure/?expression=neutral&gaze=1.25) or [speech](/figure/?expression=neutral&figure=watchman&mouth=open). Change `mouth` to `closed`, `narrow`, `open` or `wide`.

## Watch detail change with distance

Open [the four-second pullback](/figure/?surface=splat&pullback) and watch the face and clothes as the camera moves away. Reduced motion keeps the camera still. Each region switches detail independently as it shrinks. The default borders are 120 and 28 pixels, with a 10% margin to avoid repeated switches. Each change takes eight frames, or one with reduced motion.

To move the borders, pass `splatLod: { nearPixels: 140, farPixels: 32 }` to `vintageLook` or `modernLook`. The renderer builds the levels when it opens the figure. The same baked file works at all three distances.

## Walk the route

Open [the route](/figure/?motion=route) with **Pair** set to **Bare**. Both figures walk,
accelerate into a run over four seconds and slow back to a walk over the next four.
At two and six seconds the walk and run have equal weight. From the front, check
that the fingertips stay outside the hips and thighs. Drag to see the arm swing and
footfalls from the side or switch **Surface** while the figures move.
The centre marks are a metre apart. The camera follows the actors along the track.

To see one loop in place, open [idle](/figure/?motion=idle), [walk](/figure/?motion=walk),
[run](/figure/?motion=run), [backward walk](/figure/?motion=walk-back),
[backward run](/figure/?motion=run-back), [sidestep walk](/figure/?motion=sidestep-walk)
or [sidestep run](/figure/?motion=sidestep-run).

The 100STYLE Dataset - Ian Mason, Sebastian Starke and Taku Komura.
[Source, licence and changes](../../base-figures/clips/NOTICE.md).
