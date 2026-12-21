---
name: dress-with-anatomy
description: Use when fitting trim to a 3D scene or adding a decal or sign.
---

# Dress with anatomy

Run `automata anatomy list` with the build pack installed. Pick a kit that fits the span.
In the plan's `anatomy` list, give each piece an id, a kit and an `on` target.
For a door named hall-door, add this frame. Move or resize the door and the frame follows it.

```json
{ "id": "hall-frame", "kit": "door-frame", "on": "opening:hall-door", "parameters": { "depth": 0.18 } }
```

Use `opening:<id>` for a frame, `edge:<sector>/<index>` for a curb and `corner:<sector>/<index>` for a post.
Count from zero around the loop. Use `floor:<sector>` or `wall:<id>` for a kit that takes that span.
Keep each parameter between the listed minimum and maximum. Omit it to use the neutral value.

For a new kit, save a JSON blueprint with a unique id in public/content/kits/.
List the spans in `snaps`, give each parameter a `min`, `neutral` and `max`, and build the `body`
from measured dimensions such as `span` and `height`. Run `automata anatomy list` to check the kit.

Prepare signs and decals with `.agents/skills/prepare-a-texture/SKILL.md`. List the picture and its
`sign` or `decal` class in the assets in `public/automata.json`. In the plan's `decals` list, give each
an id, picture id and `on` target of `wall:<id>`, `floor:<sector>` or `opening:<id>`.
Set the centre `at2D` and `size2D` in metres on the surface. Set `turn` in degrees if needed.
Keep the whole picture on its span. To cover an opening, attach it to that opening.

Run `automata anatomy audit <id>` on the plan. Remove coplanar faces and overlaps, close open edges
and correct uneven texel density. Leave at least 15 mm of clearance around moving or hinged parts.
Fix each finding before running `automata environment build <id>`.
