# Lantern Yard

Walk the keeper from the quay through the hall to the yard. Use the left stick or WASD to move. Drag the picture, move the right stick, use the arrow keys or click and move the mouse to look. Double tap, press C or click the right stick to face forward. Jump with Space or the bottom pad button. The lantern posts and closed gate are ready for the next slice. Act has no effect yet.

From the workspace root, run `pnpm install --frozen-lockfile`, then `pnpm build`. Run `pnpm --filter @automataframework/sample-3d dev` to play. The keeper uses baked splats by default. Add `?surface=mesh` to see the same pose on the source mesh. The build generates both from the placeholder rig. Keep generated assets out of this repository.

The Medium target on a mid-range phone is 16.7 ms per frame, with a maximum of 33.3 ms. Measure on hardware.

## Moving to Examples

Wait until all six runtime packages have published versions and trusted publishing, M6-13 has passed on main and shipped in a preview, and the owner has approved the names and story and measured Medium on phone, tablet and computer in each orientation.

- Copy the sample without dependencies, build output or generated models and sounds.
- Replace workspace links with the same npm preview version. Keep the Vite pin and follow the Examples privacy rule.
- Use the starter's Vite config and remove workspace test helpers. Generate and commit assets in Examples. Once M6-19 lands, follow the base figure package instructions for the keeper.
- Run the content check, replay and three browser journeys with installed packages. Check for leftover workspace paths and links.
- Add the README, Site preview and feature map link. Show screenshots from real devices in each supported orientation in the pull request.
