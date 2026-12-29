---
name: build-an-environment
description: Use when making or changing a 3D scene with rooms, paths or outdoor spaces.
---
<!-- Generated from skills/ by scripts/sync-skills.ts. -->

# Build an environment

Use `npm run create` (`create_content`) to add content and `npm run delete` (`delete_content`) to remove it.
Change fields with `npm run edit` (`edit_content`), ids and references with `npm run rename` (`rename_content`).
Run actions via `npm run press` (`press_action`). `npm run new` (`scaffold_code`) starts files. Edit TypeScript.
Hand-edit JSON only where commands fall short. Read Nano Stores game state with `simulation.shared(score).get().coins`.

With @automataframework/world-builder installed, create a plan of kind `sectors3D` in `public/content/`.
List its id, kind and path in the content list in `public/automata.json`.
Use format 1 and a fixed seed. Measure in metres with y up and draw the plan in `[x, z]`.

## Make the route first

Draw each sector's `loop2D` counterclockwise. Draw each hole in `holes2D` clockwise inside the loop.
Give each sector an id, region, use, walkable flag, floor and ceiling. Choose floor and wall materials.
For slopes, set `floorSlope2D` or `ceilingSlope2D` to the rise per metre along x and z from the first point.

Put both ends of each opening, `a2D` and `b2D`, on the wall shared by its `from` and `to` sectors.
Choose the kind, sill and height. Set `start` to the first sector and list the destinations in `reach`.
Run `automata environment check <id>`. Fix headroom and blocked routes before adding detail.

## Dress and light the scene

1. Snap parametric trim to the openings and edges. Follow `.agents/skills/dress-with-anatomy/SKILL.md`.
2. Place prepared props on the sector floors. Follow `.agents/skills/prepare-a-prop/SKILL.md`.
3. Use `splats` only for soft shapes such as leaves, ivy and mist. Keep trunks and masonry as meshes.
   Run `automata splats scatter <id>` to try the scatter on its own.

Add camera stations at the entrance, along the route and at the goal. Give each an id, `position3D`,
`lookAt3D` and lens. Run `automata environment check <id>` again, then `automata environment build <id>`.
To bake light again with the same built geometry, run `automata environment light <id>`.

Make sure the game exposes the stations and looks for inspection. Run `npm run build`, then
`automata inspect <id>`. Look at the native pictures and reports in `shots/inspect/`.
Can you see where to go and what to use? Follow the Visual craft checklist in
`.agents/skills/inspect-before-showing/SKILL.md`. Fix weak views, rebuild and compare the pictures.
