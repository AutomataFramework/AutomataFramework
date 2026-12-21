---
name: direct-a-performance
description: Use when scripting motion, a two-actor scene, an ensemble or speech.
---

# Direct a performance

Generate camera-aligned key-pose reference sheets first. Use a side three-quarter view for idle, walk contact,
passing, run drive, jump apex and landing. Use a front three-quarter view for wave beats, reach and handoff.
Start with a figure from `.agents/skills/author-a-character/SKILL.md`. Run `automata figure pose keeper`
with the appearance id to sample joint positions every 30 ticks through a two-second walk and wave.

## Move one actor

Use `scene` from @automataframework/3d/scene and `cast` from @automataframework/characters-3d. Spawn once.

```ts
const actor = scene.spawnFigure3D(world, 'keeper-figure')
actor.add(cast.motion3D)
const intent = actor.get(cast.motion3D)!.intent
```

Start `position3D` at the feet in world metres. Set `facing3D`. Each tick call
`cast.advanceMotion3D(intent, nextPosition, legLength)` with a new position and hip-to-ankle length in metres.
It updates travel, speed and stride phase from horizontal displacement. Use `capsuleFeet3D` from
@automataframework/physics after moving a capsule. Call `cast.jumpMotion3D(intent, grounded, velocityY)`
every tick from first ground contact through takeoff, flight and recovery.
Shape the pose with `idle`, `breath`, `shift`, `lean`, `crouch` and `react`.

Set `intent.lookAt3D` and `intent.right.target3D` to the handle's world position for a reach.
Set `intent.action` to `{ kind: 'reach', progress: 0.5 }` at mid-reach. Move `progress` from 0 to 1.
Choose `wave`, `reach`, `point`, `guard`, `recoil`, `balance`, `fall` or `recover`. Clear actions and targets after use.

Each hand takes `target3D`, an optional `orientation3D` quaternion and `grip` from 0 (open) to 1 (closed).
Override grip in `fingers` for `thumb`, `index`, `middle`, `ring` or `pinky`. Point keeps the right index straight.
Set `spread` from -1 (together) to 1 (fanned). Leave the waving hand open.

On `intent.face`, set `lids` (0 open to 1 closed) and `browLift` (-1 lowered to 1 raised) by side.
Both take pairs like `{ left: 1, right: 0 }` and default to `blink` and `brows`. Give actors distinct integer
`blinkSeed` values. Set `eyeLead` from 0 to 1 for the eyes' share of gaze. Read solved values on `feet.face`.

Query ground under each foot and toe, excluding the actor's collider. Return floor height in metres or
`null` over gaps. Use `() => 0` only on flat ground. Step once per tick after setting intent.

```ts
scene.stepFigures3D(world, (entity, figure) => [cast.proceduralLayer3D(entity, figure, ground)])
```

Save `motion3D` with the world. Draw the solved `pose3D` with `drawFigure3D` from @automataframework/3d.

## Pass a parcel

Spawn two figures with `motion3D` in order. Call `livePair3D(centre)`, then `poseCast3D(world, pair, ground)` at tick 0.
Call `stepLivePair3D(pair)` then pose the cast each tick. Draw a cube of side `parcelWidth3D` at `pair.object3D`.
At `contactTick3D` (120), check both hands on opposite sides of the parcel centred at `pair.grip3D`.
Step once more and check that the parcel follows the receiver.

## Cue a group and time speech

Pass `troupe3D(script)` an array of `ActorScript3D` in spawn order. Each actor needs `waypoints`, `actions`
and `speech`. Use empty lists for no actions or speech. The troupe assigns blink seeds in cast order.

```json
{
  "waypoints": [{ "tick": 0, "position3D": { "x": 0, "y": 0, "z": 0 } }],
  "actions": [{ "tick": 12, "duration": 60, "kind": "wave" }],
  "speech": [{ "tick": 18, "mouth": 0.8 }, { "tick": 24, "mouth": 0 }]
}
```

Start at tick 0. Increase waypoint ticks by whole numbers. Repeat a position to wait. Add `facing3D` to turn.
The first active action wins. Pose tick zero, then call `stepTroupe3D(troupe)` and `poseCast3D(world, troupe, ground)`.
For solo speech use `speech3D(cues, tick)` for mouth or `viseme3D(cues, tick)` for mouth, jawDrop and round.
Values ease into each key over up to five ticks. Set a zero key for silence. Play voice separately.

Render matching 3D orthographic poses in Chromium. Align the camera, floor and scale with each reference.
Compare silhouettes, joint angles and weight shifts side by side. Scrub for slips, snaps and clipping.
Recreate the cast and replay from tick zero with identical inputs. Compare game hashes every tick with cloth
on, off and reset every 60 ticks. Check live scenes with `.agents/skills/inspect-before-showing/SKILL.md`.
