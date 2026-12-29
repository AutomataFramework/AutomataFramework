---
name: dress-with-anatomy
description: Use when fitting trim to a 3D scene or adding a decal or sign.
---
<!-- Generated from skills/ by scripts/sync-skills.ts. -->

# Dress with anatomy

Use `npm run create` (`create_content`) to add content and `npm run delete` (`delete_content`) to remove it.
Change fields with `npm run edit` (`edit_content`), ids and references with `npm run rename` (`rename_content`).
Run actions via `npm run press` (`press_action`). `npm run new` (`scaffold_code`) starts files. Edit TypeScript.
Hand-edit JSON only where commands fall short. Read Nano Stores game state with `simulation.shared(score).get().coins`.

Run `automata anatomy list` with the build pack installed. Pick a kit that fits the span.
In the plan's `anatomy` list, give each piece an id, a kit and an `on` target.
For a door named hall-door, add this frame. Move or resize the door and the frame follows it.

```json
{ "id": "hall-frame", "kit": "door-frame", "on": "opening:hall-door", "parameters": { "depth": 0.18 } }
```

Use `opening:<id>` for a frame, `edge:<sector>/<index>` for a curb and `corner:<sector>/<index>` for a post.
Count from zero around the loop. Use `floor:<sector>` or `wall:<id>` for a kit that takes that span.
Use a hyphen in `wall:<sector>-<index>` and a slash for edges and corners. The first wall of hall is `wall:hall-0`.
Keep each parameter between the listed minimum and maximum. Omit it to use the neutral value.

For a new kit, save a JSON blueprint with a unique id in public/content/kits/.
List the spans in `snaps`, give each parameter a `min`, `neutral` and `max`, and build the `body`
from measured dimensions such as `span` and `height`. Run `automata anatomy list` to check the kit.

For every sign or decal in the plan's `decals` list, add `--vintage` to `automata asset prepare`.
Follow `.agents/skills/prepare-a-texture/SKILL.md`. In `public/automata.json`, list the image under `assets`
with its id, `"class": "sign"` or `"class": "decal"` and the path `textures/<id>/<id>.vintage.png`.
Give each placement an id. Set `picture` to the image id and `on` to `wall:<id>`, `floor:<sector>` or `opening:<id>`.
Set the centre `at2D` and `size2D` in metres on the surface. Set `turn` in degrees if needed.
Keep the whole picture on its span. To cover an opening, attach it to that opening.

Run `automata anatomy audit <id>` on the plan. Remove coplanar faces and overlaps, close open edges
and correct uneven texel density. Leave at least 15 mm of clearance around moving or hinged parts.
Fix each finding before running `automata environment build <id>`.
