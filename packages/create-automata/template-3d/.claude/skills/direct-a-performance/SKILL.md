---
name: direct-a-performance
description: Use when scripting motion, a two-actor scene, an ensemble or speech.
---

# Direct a performance

Start with a figure from `.agents/skills/author-a-character/SKILL.md`. Run `automata figure pose keeper`
with the appearance id. Read the joint positions every 30 ticks through a two-second walk and wave.

## Move one actor

Use `scene` from @automataframework/3d/scene and `cast` from @automataframework/characters-3d. Spawn once.

```ts
const actor = scene.spawnFigure3D(world, 'keeper-figure')
actor.add(cast.motion3D)
```

Each tick, set `actor.get(cast.motion3D)!.intent`. Put `position3D` at the feet in world metres.
Set directions `facing3D` and `travel3D`, then `speed` in m/s. Advance `phase` by one per stride.
After moving a capsule, use `capsuleFeet3D` from @automataframework/physics and the actual speed.
Shape the pose with `idle`, `breath`, `shift`, `lean`, `crouch` and `react`.

Set `intent.lookAt3D` and `intent.right.target3D` to the handle's world position for a reach.
Set `intent.action` to `{ kind: 'reach', progress: 0.5 }` at mid-reach. Move `progress` from 0 to 1.
Choose `wave`, `reach`, `point`, `guard`, `recoil`, `balance`, `fall` or `recover`. Clear actions and targets after use.

Each hand takes a `target3D`, an optional `orientation3D` quaternion and `grip` from 0 (open) to 1 (closed).
Override grip in `fingers` for any of `thumb`, `index`, `middle`, `ring` and `pinky`, such as `{ ring: 1, pinky: 1 }`.
Set `spread` from -1 (together) to 1 (fanned). Point keeps the right index straight.

On `intent.face`, set `lids` (0 open to 1 closed) and `browLift` (-1 lowered to 1 raised) by side.
Both take pairs like `{ left: 1, right: 0 }` and default to `blink` and `brows`. Automatic blinks close both lids.
Set `eyeLead` from 0 (default) to 1 for the eyes' share of gaze. Even without facial joints, read `eyeGaze`,
`lids` and `browLift` on `feet.face`.

Pass `ground` a world point. Return floor height in metres or `null` over gaps. Use `() => 0` only on flat ground.
Query beneath each foot and toe, excluding the actor's collider. Step once per tick after setting intent.

```ts
scene.stepFigures3D(world, (entity, figure) => [cast.proceduralLayer3D(entity, figure, ground)])
```

Save the actor's `motion3D` with the world. Read foot plants, tick and the solved face from `feet`.
Draw the solved `pose3D` with `drawFigure3D` from @automataframework/3d. Keep the steps out of draw.

## Pass a parcel

Spawn two figures with `motion3D` in order. Call `livePair3D(centre)`, then `poseCast3D(world, pair, ground)` at tick 0.
Each tick after that, call `stepLivePair3D(pair)` then pose the cast again. This already steps the figures.

Draw the parcel at `pair.object3D` with side length `parcelWidth3D`. Stop at `contactTick3D`, tick 120.
Check that the parcel is centred at `pair.grip3D` with the giver's right hand and receiver's left on opposite sides.
Step once more and check that the parcel follows the receiver.

## Cue a group and time speech

Pass `troupe3D(script)` an array of `ActorScript3D` in spawn order. Each actor needs `waypoints`, `actions`
and `speech`. Use empty lists for no actions or speech. This actor stands still, waves and speaks.

```json
{
  "waypoints": [{ "tick": 0, "position3D": { "x": 0, "y": 0, "z": 0 } }],
  "actions": [{ "tick": 12, "duration": 60, "kind": "wave" }],
  "speech": [{ "tick": 18, "mouth": 0.8 }, { "tick": 24, "mouth": 0 }]
}
```

Start at tick 0. Give each later waypoint a larger whole tick and a position. Add `facing3D` to face
away from the direction of travel. Repeat a position to wait. The first active action wins if two overlap.
Pose the troupe at tick zero. Then call `stepTroupe3D(troupe)` and `poseCast3D(world, troupe, ground)` each tick.

Set `intent.face.mouth` with `speech3D(cues, tick)` for a solo actor. The troupe handles this for you.
Values hold until the next cue, from 0 closed to 1 open. Draw the mouth with the head and play voice separately.

To rewind, make the pair or troupe again, pose tick zero to reset the feet and step through every tick to the cue.
Keep the script, spawn order, ground and inputs the same. Replay with cloth on, off and reset every 60 ticks.
Check that game hashes match at every tick. Inspect native pictures of the plants, grips and expressions
with `.agents/skills/inspect-before-showing/SKILL.md`.
