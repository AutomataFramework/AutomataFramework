# Follow a runner through a still area

The [valley scene](scene2D.json) uses the [trail camera](cameras2D.json). The runner starts at (160, 90). Move the runner to the right while keeping the same height.

The camera holds its position until the runner passes x = 176, half the 32-pixel width beyond the centre. Once the camera starts moving, the runner must come back within 14.4 pixels of the moving centre for it to stop. After it stops, the runner can move back out to 16 pixels before the camera starts again.

The two axes work independently. The 16-pixel height gives the runner 8 pixels of vertical room before the camera starts and 7.2 pixels on the way back.

The example uses `smoothTicks: 6` for a damped response. Set it to 0 or 1 to snap to the requested position in one tick. A camera cut or a new target clears the previous motion.

Move the runner to x = 1200 and wait. The camera eases toward its right limit at x = 1120. Once it settles, moving the runner back to x = 1000 gives the same response whether you waited an odd or even number of ticks.
