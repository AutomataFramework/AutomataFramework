---
name: build-a-piece
description: Use when building a reusable solid 3D prop from simple shapes.
---
<!-- Generated from skills/ by scripts/sync-skills.ts. -->

# Build a piece

Use `npm run create` (`create_content`) to add content and `npm run delete` (`delete_content`) to remove it.
Change fields with `npm run edit` (`edit_content`), ids and references with `npm run rename` (`rename_content`).
Run actions via `npm run press` (`press_action`). `npm run new` (`scaffold_code`) starts files. Edit TypeScript.
Hand-edit JSON only where commands fall short. Read Nano Stores game state with `simulation.shared(score).get().coins`.

Pick a short name and put the piece under that key in the environment's `pieces`.
Break the silhouette into at most 256 boxes, wedges and upright 12-sided cylinders.
Use metres and put the origin at floor level. Each position is the part's centre.
Give boxes and wedges a positive `size3D`. A wedge rises toward positive X.
Give cylinders positive `radius` and `height`. Use a unit quaternion for an optional
`rotation3D`, a six-digit hex color and `"solid": false` for decoration.

For a low wooden bench on two metal legs, write

```json
{
  "parts": [
    {
      "shape": "box",
      "size3D": {
        "x": 1.6,
        "y": 0.08,
        "z": 0.4
      },
      "position3D": {
        "x": 0,
        "y": 0.45,
        "z": 0
      },
      "color": "#8a5a3c"
    },
    {
      "shape": "cylinder",
      "radius": 0.04,
      "height": 0.45,
      "position3D": {
        "x": -0.7,
        "y": 0.22,
        "z": 0
      },
      "color": "#3b3f46"
    },
    {
      "shape": "cylinder",
      "radius": 0.04,
      "height": 0.45,
      "position3D": {
        "x": 0.7,
        "y": 0.22,
        "z": 0
      },
      "color": "#3b3f46"
    }
  ]
}
```

Place it in a sector with a unique id, the piece name and a local `position3D`.
Run `automata check` and inspect the compiled model and colliders together.
