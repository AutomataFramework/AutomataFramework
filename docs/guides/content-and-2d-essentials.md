# Content files, 2D lighting, sound and physics

Each JSON block is a complete file. Save it as `public/content/<id>.json`. Add an entry to `content` in `public/automata.json` with the same `kind`, `id` and `uid`, plus a path relative to `public`, such as `"path": "content/welcome.json"`.

For all the story examples together, list `talk`, `items`, `trade`, `journal`, `paths`, `brains` and `sequences` in the manifest's `extensions`. Add the message keys used for words, labels and names to each language in `messages/`. Register images named `coins` and `key` in the manifest's assets, or substitute your own image IDs.

From the game folder, run `npx automata check --write` to upgrade files, assign missing UIDs and save the standard form. Review the diff, then run `npx automata check` to catch missing references. Keep a file's UID when renaming it. Give a copy its own ID and let the command assign a fresh UID.

## Dialogue

In `welcome.json`, the file, card and line each have an ID. Give the message `gateHint` a translation such as “The brass key opens the gate.”

```json
{
  "format": 2,
  "kind": "dialogue",
  "id": "welcome",
  "uid": "uid://avjs5r4ni32lg",
  "cards": [
    { "id": "hint", "lines": [{ "id": "key", "words": "gateHint" }] }
  ]
}
```

## Items and shop

The currency is an inventory item. In `goods.json`, both items belong to the same group. A stack of one limits the player to one key.

```json
{
  "format": 1,
  "kind": "items",
  "id": "goods",
  "uid": "uid://6tjvilr27ena2",
  "kinds": [{ "id": "pocket", "label": "pocketLabel" }],
  "items": [
    { "id": "coin", "name": "coinName", "kind": "pocket", "icon": "coins", "stack": 99 },
    { "id": "brass-key", "name": "keyName", "kind": "pocket", "icon": "key", "stack": 1 }
  ]
}
```

In `stall.json`, `items` names the file and `money` names an item in it. The stall sells one key for three coins. Keep the empty `buys` list when the shop buys nothing back.

```json
{
  "format": 2,
  "kind": "shop",
  "id": "stall",
  "uid": "uid://c0tkb4j7vh9a4",
  "name": "stallName",
  "items": "goods",
  "money": "coin",
  "sells": [{ "id": "offer", "item": "brass-key", "price": 3, "stock": 1 }],
  "buys": []
}
```

## Journal clues

Use the `found` kind for `clues.json`. Run the `journal.find` action with `{ "found": "clues", "id": "lock" }` when the player inspects the gate. Repeating the discovery leaves the count unchanged.

```json
{
  "format": 1,
  "kind": "found",
  "id": "clues",
  "uid": "uid://9cm95inr7eg3m",
  "groups": [{ "id": "gate", "label": "gateLabel" }],
  "things": [{ "id": "lock", "group": "gate", "name": "lockName", "icon": "key", "says": "gateHint" }]
}
```

## A daily routine

In a shared schedule, the first matching row wins. Put later hours first in `routine.json`. The last row covers midnight until 06:00.

```json
{
  "format": 1,
  "kind": "schedule",
  "id": "routine",
  "uid": "uid://6cfhnruuekv77",
  "rows": [
    { "id": "evening", "fromHour": 18, "want": "rest" },
    { "id": "morning", "fromHour": 6, "want": "watch" },
    { "id": "night", "fromHour": 0, "want": "rest" }
  ]
}
```

In `keeper.json`, match each `want` to a behaviour tree. This example uses short waits on watch and longer waits at rest. Import `createBrainRunner` from `@automataframework/extensions/brains` and call `createBrainRunner(rules, [schedule])`. Supply the brain file to the runner's `update` method.

```json
{
  "format": 2,
  "kind": "brain",
  "id": "keeper",
  "uid": "uid://cc2ae0qq5i0a6",
  "near": { "steps": 2, "stepSize": 16 },
  "dayTicks": 2400,
  "schedule": "routine",
  "wants": [
    { "id": "watch", "score": 0, "tree": { "id": "scan", "type": "wait", "ticks": 15 } },
    { "id": "rest", "score": 0, "tree": { "id": "sleep", "type": "wait", "ticks": 60 } }
  ]
}
```

## A cutscene with movement, camera and dialogue

Start the keeper at `stall` on the map in `quay.json`. The edge connects two positions in pixels.

```json
{
  "format": 2,
  "kind": "paths",
  "id": "quay",
  "uid": "uid://7fv7524b82mgg",
  "graph": {
    "places": [
      { "id": "stall", "position2D": { "x": 96, "y": 90 } },
      { "id": "gate", "position2D": { "x": 160, "y": 90 } }
    ],
    "edges": [{ "id": "walk", "from": "stall", "to": "gate", "cost": 1 }]
  }
}
```

In `arrival.json`, the outer `shot` holds the camera request. The inner `shot` gives its position and zoom. The camera blends to the gate, stays there through the conversation and returns over 12 ticks.

```json
{
  "format": 3,
  "kind": "sequence",
  "id": "arrival",
  "uid": "uid://2g73g4076eoui",
  "paths": "quay",
  "steps": [
    { "id": "walk", "type": "move", "who": "keeper", "to": "gate" },
    {
      "id": "frame",
      "type": "camera2D",
      "shot": { "shot": { "position2D": { "x": 160, "y": 90 }, "zoom": 2 }, "blendTicks": 12 }
    },
    { "id": "hint", "type": "say", "talk": "welcome", "card": "hint" },
    { "id": "return", "type": "camera2D", "shot": { "release": true, "blendTicks": 12 } }
  ]
}
```

Import `createSequencer` from `@automataframework/extensions/sequences`. Supply it with a `walker` callback for `keeper`, a `talker` and a `talks` callback. The walker needs the path map, blockers, walk state, current `position2D` and speed. A brain file alone does not create a walker. Use `module2D` with a scene that names a [2D camera](../examples/cameras2D.md). Register the sequence actions and start `arrival` with `sequences.start` and `{ "id": "arrival" }`.

## Make a sound without an audio asset

In `chime.json`, choose exactly one of `voice`, `file` or `source`. This voice sweeps upwards over 0.2 seconds. Available waves are `sine`, `triangle`, `square`, `saw` and `noise`. Give [noise a seed](../examples/sound-voice.json) to repeat the same sound.

```json
{
  "format": 1,
  "kind": "sound",
  "id": "chime",
  "uid": "uid://1jvbmk9nl0uur",
  "voice": {
    "wave": "sine",
    "hertz": { "from": 440, "to": 880 },
    "seconds": { "attack": 0.01, "hold": 0.04, "release": 0.15 }
  }
}
```

## Light a 2D sprite

![Light from the lighthouse reflected in the water at Lantern Bay](pictures/content-and-2d-essentials.png)

[Reproduce](../guides.md#reproduce-a-picture) state [`content-and-2d-essentials`](states.json) from [`lit2d`](../../examples/lit2d/src/main.ts)
with `automata shot --tick 0 --size computer --file content-and-2d-essentials.png`.

Register the lighting module alongside the sprite stage in the game's `modules` array.

```ts
import { module2D } from '@automataframework/2d'
import { lightModule2D } from '@automataframework/2d/light'

export const modules = [module2D({ scene: 'pier' }), lightModule2D()]
```

Save the scene as `pier.json`. The ambient light sets the light level outside the lamp's reach. The lamp and the key share a plane. The fan is a separate example of a force placed in the same scene.

```json
{
  "format": 1,
  "kind": "scene2D",
  "id": "pier",
  "uid": "uid://4gm6av97kb242",
  "objects": [
    {
      "id": "sky",
      "components": { "light2D": { "id": "night", "type": "ambient", "colour": "#202038" } }
    },
    {
      "id": "lamp",
      "position2D": { "x": 120, "y": 80 },
      "components": {
        "light2D": { "id": "lantern", "type": "point", "colour": "#ffac40", "radius": 64, "height": 12 }
      }
    },
    {
      "id": "prize",
      "position2D": { "x": 136, "y": 80 },
      "components": { "sprite2D": { "picture": "key", "shading": "lit" } }
    },
    {
      "id": "fan",
      "position2D": { "x": 120, "y": 80 },
      "components": {
        "effector2D": {
          "id": "breeze",
          "enabled": true,
          "shape": { "circle": 48 },
          "effect": "wind",
          "direction2D": { "x": 1, "y": 0 },
          "strength": 10,
          "affects": ["bodies"]
        }
      }
    }
  ]
}
```

Move the key beyond the 64-pixel radius to see the ambient light alone. Point lights default to `intensity: 1`, smooth falloff and `reach: "plane"`. Use `reach: "scene"` to light other planes with `receivesLight: true`. If a light disappears, inspect `lightReport2D(renderer).lowered` from `@automataframework/2d/light` after drawing.

## Apply a force with effectors

The fan pushes a dynamic physics body to the right within 48 pixels of its centre. A sprite alone has no body. Import `loadPhysics2D` and `physicsModule2D` from `@automataframework/physics/2d`. Add `physicsModule2D(await loadPhysics2D())` to the modules. For the key, add `"body2D": { "type": "rigidbody", "shapes": [{ "id": "box", "shape": "box", "size2D": { "x": 16, "y": 16 } }] }` alongside `sprite2D` in `prize.components`.

| `effect` | Positive strength |
| --- | --- |
| `wind` | Pushes along the normalised direction. |
| `attract` | Pulls towards the centre. |
| `repel` | Pushes away from the centre. |
| `drag` | Opposes velocity in proportion to speed. |

Use `affects` to select `bodies`, `springs` or `particles`. The particle samplers accept wind and drag. Pass them the effectors covering the emitter. For a spatial volume, use `effector3D`, `direction3D` and a `sphere` radius or a three-axis `box` in metres. See the [3D rules](3d-rules.md).

## Size theme corners

Choose `corners.card`, `corners.button` or `corners.small` in a theme file. Supply both `size` and `steep`. The schema labels size in pixels, but the [shell renderer](../../packages/shell/src/theme/shape.ts) multiplies it by the element's computed font size. In `harbour.json`, a 16-pixel button font gives an 8-pixel corner before the shape clamps it to fit. Larger `steep` values make the corner squarer.

```json
{
  "format": 1,
  "kind": "theme",
  "id": "harbour",
  "uid": "uid://1871hh10t1s2e",
  "corners": { "button": { "size": 0.5, "steep": 3.2 } }
}
```
