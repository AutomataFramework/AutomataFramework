---
name: direct-a-performance
description: Use when scripting motion, a two-actor scene, an ensemble or speech.
---

# Direct a performance

Start with a figure from `.agents/skills/author-a-character/SKILL.md`. Run `automata figure pose keeper`
with the appearance id. Read the joint positions every 30 ticks through a two-second walk and wave.

## Move one actor

Use the figure id to spawn the actor once. In this example, `scene` comes from @automataframework/3d/scene
and `cast` from @automataframework/characters-3d.

```ts
const actor = scene.spawnFigure3D(world, 'keeper-figure')
actor.add(cast.motion3D)
```

On each game tick, read `actor.get(cast.motion3D)!.intent`. Set `position3D` at the feet in world metres.
Give `facing3D` the direction the actor faces and `travel3D` the direction of travel. Set `speed` in metres
per second and advance `phase` by one per stride. For a floating capsule, use `capsuleFeet3D` from
@automataframework/physics and the actual speed after moving. Shape the pose with `idle`, `breath`,
`shift`, `lean`, `crouch` and `react`.

To reach for a handle, set `intent.lookAt3D` and `intent.right.target3D` to the handle's world position.
Either hand, `left` or `right`, takes a `target3D`, an optional `orientation3D` quaternion and a `grip`
from 0 for open to 1 for closed. Set `intent.action` to `{ kind: 'reach', progress: 0.5 }` at mid-reach.
Move `progress` from 0 to 1. Choose `wave`, `reach`, `point`, `guard`, `recoil`, `balance`, `fall` or `recover`.
Clear the action and targets when done.

Pass a `ground` function that takes a world point and returns the floor height there in metres, or `null`
over a gap. Use `() => 0` only for a flat floor at zero. On steps and slopes, query under each foot and toe.
Leave the actor's own collider out of the query. After setting the intent, step the figures once per tick.

```ts
scene.stepFigures3D(world, (entity, figure) => [cast.proceduralLayer3D(entity, figure, ground)])
```

Save the actor's `motion3D` with the world. Its `feet` hold the planted positions, tick and face.
Draw the solved `pose3D` with `drawFigure3D` from @automataframework/3d. Keep the steps out of draw.

## Pass a parcel

Spawn two figures in order and add `motion3D` to each. Make the pair with `livePair3D(centre)`.
Call `poseCast3D(world, pair, ground)` at tick zero. Each following tick, call `stepLivePair3D(pair)`,
then pose the cast again. This already steps the figures.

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

For a single actor, set `intent.face.mouth` with `speech3D(cues, tick)`. The troupe does this for you.
Each mouth value holds until the next cue. Use 0 to close and 1 to open fully. Draw the mouth with the head
and play the voice separately. Read `feet.face` for the final gaze, blink, brows and mouth.

To rewind, make the pair or troupe again, pose tick zero to reset the feet and step through every tick to the cue.
Keep the script, spawn order, ground and inputs the same. Replay with cloth on, off and reset every 60 ticks.
Check that game hashes match at every tick. Inspect native pictures of the plants, grips and expressions
with `.agents/skills/inspect-before-showing/SKILL.md`.
