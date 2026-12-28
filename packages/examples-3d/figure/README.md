# Compare figure surfaces

Open [the glass example](/figure/?surface=splat&glass) and turn the camera halfway around the pair. The red and blue splats overlap between the figures. The nearer colour dominates. At Low, a fixed pattern of pixels shows the background through the glass.

Open [the figure example](/figure/?surface=splat). Choose **Authored** under **Pair** and **Face & hands** under **View**. Drag to turn the figures and watch the outlines as they approach the edge of the picture. Double-tap to centre them again.

Use **Surface** to switch between **Mesh** and **Splat**, or choose **Compare** to see both side by side. Watch the sleeves while the cloth moves.

Turn the camera behind the pair during a jump. The sleeves should cover the fabric beneath them while leaving the wrists visible.

To check the authored pair for gaps, pass each mesh and its baked splats to `findLayerLeaks(mesh, splats, { width: 'auto' })`. At 64 × 128, even a single exposed pixel qualifies. Pass the same dimensions to `leakProblems` for repair suggestions.

For a custom RGBA skin, paint the features you want to keep and leave the rest transparent. With `"skin": "#885533"`, transparent lips and eyes take the same dye as the cheeks.
