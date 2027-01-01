# 3D examples

Open these paths on a playable preview. The HD-2D scene uses the renderer directly. The games use the public game shell.
The source links show where the game connects the stage, controls and content.

| Route | What to try |
| --- | --- |
| [`/hd2d/`](../3d/examples/hd2d/src/play.ts) | Drag or press the arrow keys to move around the night library. Tap or press Space to switch between Vintage and Modern. |
| [`/tinted-glass/`](tinted-glass/src/main.ts) | Switch looks with Look or Space. Compare light on the [gallery floor](tinted-glass/public/content/gallery.json) with the opaque shadow at `/tinted-glass/?tint=off`. |
| [`/corners/`](corners/src/main.ts) | Tap Look or press Space to switch between Modern and Vintage. Compare the [recess](corners/public/content/cove.json) with the same view without corner shading at `/corners/?corners=off`. |
| [`/seams/`](seams/src/main.ts) | Press M to morph Paper Wings between Sun and Moon. H hides or shows both markings. S swaps spots and bands. T recolours the visible regions. |
| [`/looks/`](looks/src/main.ts) | Press L to switch between Vintage and Modern, P to compare source and palette textures, and A to cycle the sky. Try `/looks/?look=modern&textures=palette` to start with both changes. |
| [`/modern/`](modern/src/main.ts) | Press Space to start the walk through the bay, hall and pool. Switch Tier with T and Mood with M. Look for changes in water, shadows and lantern light. |
| [`/starter-3d/`](../create-automata/template-3d/src/main.ts) | Move with the left stick or WASD to reach three goals. Switch Style with L during the walk and check the camera and progress. |
| [`/figure/`](figure/src/main.ts) | Press B for the authored pair in stitched outfits. V cycles mesh, splat and comparison views. Use Space for a closer view of the face and hands. |
| [`/troupe/`](troupe/src/main.ts) | Watch hair and hems move across the cast. Hold with Space, scrub with A and D, and change scenes with V. |
| [`/pose/`](pose/src/main.ts) | Reach on the slope with Space. Press W for a close view of the wave and spread fingers. |

In Paper Wings, the game wraps the Vintage, Modern, Plain and Automata pipelines with the same
draw function. Try `/seams/?look=modern` to check the same markings under physical lighting.
The wrapper reads each tagged [figure batch](../3d/README.md#change-a-figure-during-play)
and paints its region bytes before handing the frame to the selected pipeline.

The wave sets `eyeLead`, `lids` and `browLift`. The example rigs turn the head and neck but have no
separate eye, lid or brow joints. Read the solved values on `feet.face` or use a
[rig with mapped joints](../characters/README.md#walk-and-pose-a-figure) to animate them.

The figure and troupe examples use the same [cloth and hair extension](../characters/README.md#draw-cloth-in-vintage-and-modern).
Each actor has a distinct owner so two actors wearing the same outfit can move independently.
