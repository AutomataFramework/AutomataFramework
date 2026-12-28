# Compare figure surfaces

Open [the glass example](/figure/?surface=splat&glass) and turn the camera halfway around the pair. The red and blue splats overlap between the figures. The nearer colour dominates. At Low, a fixed pattern of pixels shows the background through the glass.

The [figure gallery](/figure/) opens on the **Dressed** pair in **Splats** mode with vintage lighting. Choose **Face & hands** under **View**. Drag to turn the figures and watch the outlines as they approach the edge of the picture. Double-tap to centre them again.

Open [the bare meshes](/figure/?pair=bare&surface=mesh) or switch **Pair** to change outfits. Use **Surface** to switch between **Mesh** and **Splats**, or choose **Compare** to see both side by side. Watch the sleeves while the cloth moves.

Turn the camera behind the pair during a jump. The sleeves should cover the fabric beneath them while leaving the wrists visible.

To check the authored pair for gaps, pass each mesh and its baked splats to `findLayerLeaks(mesh, splats, { width: 'auto' })`. At 64 × 128, even a single exposed pixel qualifies. Pass the same dimensions to `leakProblems` for repair suggestions.

For a custom RGBA skin, paint the features you want to keep and leave the rest transparent. With `"skin": "#885533"`, transparent lips and eyes take the same dye as the cheeks.

Open a close-up of [joy](/figure/?expression=joy) or [surprise](/figure/?expression=surprise&figure=automata-girl).
Change `expression` to `neutral`, `anger`, `sorrow`, `fear` or `disgust` to compare the brows, lids, cheeks and mouth.

The gallery bakes 48,000 splats for each bare figure from the bundled mesh, with extra samples around the eyes and mouth. Portraits use the figure’s own splats. Choose `keeper` (the default), `watchman`, `automata-girl` or `automata-boy` with `figure`.
Try [sideways gaze](/figure/?expression=joy&gaze=-0.4), [a head turn](/figure/?expression=neutral&gaze=1.25) or [speech](/figure/?expression=neutral&figure=watchman&mouth=open). Change `mouth` to `closed`, `narrow`, `open` or `wide`.
