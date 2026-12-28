# Compare figure surfaces

Open [the glass example](/figure/?surface=splat&glass) and turn the camera halfway around the pair. The red and blue splats overlap between the figures. The nearer colour dominates. At Low, a fixed pattern of pixels shows the background through the glass.

Open [the figure example](/figure/?surface=splat). Choose **Authored** under **Pair** and **Face & hands** under **View**. Drag to turn the figures and watch the outlines as they approach the edge of the picture. Double-tap to centre them again.

Use **Surface** to switch between **Mesh** and **Splat**, or choose **Compare** to see both side by side. Watch the sleeves while the cloth moves.

## Watch detail change with distance

Open [the four-second pullback](/figure/?surface=splat&pullback) and watch the face and clothes as the camera moves away. Reduced motion keeps the camera still. Each region switches detail independently as it shrinks. The default borders are 120 and 28 pixels, with a 10% margin to avoid repeated switches. Each change takes eight frames, or one with reduced motion.

To move the borders, pass `splatLod: { nearPixels: 140, farPixels: 32 }` to `vintageLook` or `modernLook`. The renderer builds the levels when it opens the figure. The same baked file works at all three distances.
